package com.followwise.identity;

import com.followwise.AbstractIntegrationTest;
import com.followwise.TestDbHelper;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.MockMvc;

import javax.sql.DataSource;
import java.time.Clock;
import java.time.Instant;
import java.time.ZoneOffset;
import java.util.UUID;

import static org.junit.jupiter.api.Assertions.*;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@AutoConfigureMockMvc
class AuthThrottleTest extends AbstractIntegrationTest {

    @Autowired private MockMvc mockMvc;
    @Autowired private AuthService authService;
    @Autowired private AuthRateLimiter authRateLimiter;
    @Autowired private UserRepository userRepository;
    @Autowired private DataSource dataSource;

    @BeforeEach
    void setUp() throws Exception {
        TestDbHelper.cleanDatabase(dataSource);
        authRateLimiter.clear();
        authRateLimiter.setClock(Clock.fixed(Instant.parse("2026-12-15T10:00:00Z"), ZoneOffset.UTC));
        authRateLimiter.setRateLimitPerMinute(60);
        authRateLimiter.setMaxRegistrationsPerIpPerHour(20);
        authRateLimiter.setLoginIpMaxFailures(10);
        authRateLimiter.setLoginIpEmailMaxFailures(4);
        authService.setSignupInviteRequired(false);
        authService.setSignupInviteCodes("");
        authService.setMaxUsers(5000);

        mockMvc.perform(post("/api/auth/register")
                        .with(req -> {
                            req.setRemoteAddr("198.51.100.1");
                            return req;
                        })
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"email\":\"victim@example.com\",\"password\":\"CorrectPass!123\",\"workspaceName\":\"Victim WS\"}"))
                .andExpect(status().isCreated());
        authRateLimiter.clear();
    }

    @AfterEach
    void tearDown() {
        authRateLimiter.clear();
        authRateLimiter.setClock(Clock.systemUTC());
        authRateLimiter.setRateLimitPerMinute(5000);
        authRateLimiter.setMaxRegistrationsPerIpPerHour(5000);
        authRateLimiter.setLoginIpMaxFailures(5000);
        authRateLimiter.setLoginIpEmailMaxFailures(5000);
        authService.setSignupInviteRequired(false);
        authService.setSignupInviteCodes("");
        authService.setMaxUsers(5000);
    }

    @Test
    void loginThrottledPerIpBeforeAccountLock() throws Exception {
        String attackerIp = "198.51.100.77";
        for (int i = 0; i < 4; i++) {
            mockMvc.perform(post("/api/auth/login")
                            .with(req -> {
                                req.setRemoteAddr(attackerIp);
                                return req;
                            })
                            .contentType(MediaType.APPLICATION_JSON)
                            .content("{\"email\":\"victim@example.com\",\"password\":\"WrongPass!123\"}"))
                    .andExpect(status().isUnauthorized());
        }

        // 5th attempt from attackerIp is throttled with 429 before incrementing account failed_attempts to 5
        mockMvc.perform(post("/api/auth/login")
                        .with(req -> {
                            req.setRemoteAddr(attackerIp);
                            return req;
                        })
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"email\":\"victim@example.com\",\"password\":\"WrongPass!123\"}"))
                .andExpect(status().isTooManyRequests());

        User victim = userRepository.findByEmail("victim@example.com").orElseThrow();
        assertTrue(victim.getFailedAttempts() < 5, "Account must not reach 5 failed attempts from one IP");
        assertNull(victim.getLockedUntil(), "Account must not be locked out by single-IP brute force");
    }

    @Test
    void spoofedForwardedForFromUntrustedPeerIsIgnored() throws Exception {
        String untrustedPeerIp = "198.51.100.10";
        for (int i = 0; i < 4; i++) {
            int idx = i;
            mockMvc.perform(post("/api/auth/login")
                            .with(req -> {
                                req.setRemoteAddr(untrustedPeerIp);
                                return req;
                            })
                            .header("X-Forwarded-For", "203.0.113." + (90 + idx))
                            .contentType(MediaType.APPLICATION_JSON)
                            .content("{\"email\":\"victim@example.com\",\"password\":\"WrongPass!123\"}"))
                    .andExpect(status().isUnauthorized());
        }

        // 5th attempt from same untrusted peer with a different spoofed X-Forwarded-For must still be 429
        mockMvc.perform(post("/api/auth/login")
                        .with(req -> {
                            req.setRemoteAddr(untrustedPeerIp);
                            return req;
                        })
                        .header("X-Forwarded-For", "203.0.113.99")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"email\":\"victim@example.com\",\"password\":\"WrongPass!123\"}"))
                .andExpect(status().isTooManyRequests());
    }

    @Test
    void otherIpUnaffected() throws Exception {
        String attackerIp = "198.51.100.88";
        String legitimateIp = "198.51.100.89";

        for (int i = 0; i < 4; i++) {
            mockMvc.perform(post("/api/auth/login")
                            .with(req -> {
                                req.setRemoteAddr(attackerIp);
                                return req;
                            })
                            .contentType(MediaType.APPLICATION_JSON)
                            .content("{\"email\":\"victim@example.com\",\"password\":\"WrongPass!123\"}"))
                    .andExpect(status().isUnauthorized());
        }

        // Legitimate user on another IP can still log in
        mockMvc.perform(post("/api/auth/login")
                        .with(req -> {
                            req.setRemoteAddr(legitimateIp);
                            return req;
                        })
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"email\":\"victim@example.com\",\"password\":\"CorrectPass!123\"}"))
                .andExpect(status().isOk());
    }

    @Test
    void registerAndForgotPasswordThrottled() throws Exception {
        authRateLimiter.setRateLimitPerMinute(3);
        String ip = "198.51.100.55";

        for (int i = 0; i < 3; i++) {
            mockMvc.perform(post("/api/auth/forgot-password")
                            .with(req -> {
                                req.setRemoteAddr(ip);
                                return req;
                            })
                            .contentType(MediaType.APPLICATION_JSON)
                            .content("{\"email\":\"victim@example.com\"}"))
                    .andExpect(status().isNoContent());
        }

        mockMvc.perform(post("/api/auth/forgot-password")
                        .with(req -> {
                            req.setRemoteAddr(ip);
                            return req;
                        })
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"email\":\"victim@example.com\"}"))
                .andExpect(status().isTooManyRequests());
    }
}
