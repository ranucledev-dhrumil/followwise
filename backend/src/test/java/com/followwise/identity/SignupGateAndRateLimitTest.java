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

import static org.junit.jupiter.api.Assertions.*;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@AutoConfigureMockMvc
class SignupGateAndRateLimitTest extends AbstractIntegrationTest {

    @Autowired private MockMvc mockMvc;
    @Autowired private AuthService authService;
    @Autowired private AuthRateLimiter authRateLimiter;
    @Autowired private UserRepository userRepository;
    @Autowired private DataSource dataSource;

    @BeforeEach
    void setUp() throws Exception {
        TestDbHelper.cleanDatabase(dataSource);
        authRateLimiter.clear();
        authRateLimiter.setClock(Clock.fixed(Instant.parse("2026-12-14T10:00:00Z"), ZoneOffset.UTC));
        authRateLimiter.setRateLimitPerMinute(60);
        authRateLimiter.setMaxRegistrationsPerIpPerHour(20);
        authRateLimiter.setLoginIpMaxFailures(10);
        authRateLimiter.setLoginIpEmailMaxFailures(4);
        authService.setSignupInviteRequired(false);
        authService.setSignupInviteCodes("");
        authService.setMaxUsers(5000);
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
    void registerWithoutInviteCodeRejected() throws Exception {
        authService.setSignupInviteRequired(true);
        authService.setSignupInviteCodes("beta-code-alpha,beta-code-beta");

        // Missing inviteCode -> 403
        mockMvc.perform(post("/api/auth/register")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"email\":\"u1@example.com\",\"password\":\"Str0ngPass!123\",\"workspaceName\":\"WS1\"}"))
                .andExpect(status().isForbidden());

        // Wrong inviteCode -> 403
        mockMvc.perform(post("/api/auth/register")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"email\":\"u1@example.com\",\"password\":\"Str0ngPass!123\",\"workspaceName\":\"WS1\",\"inviteCode\":\"wrong-code\"}"))
                .andExpect(status().isForbidden());

        // Valid inviteCode -> 201
        mockMvc.perform(post("/api/auth/register")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"email\":\"u1@example.com\",\"password\":\"Str0ngPass!123\",\"workspaceName\":\"WS1\",\"inviteCode\":\"beta-code-beta\"}"))
                .andExpect(status().isCreated());
    }

    @Test
    void registerGlobalUserCapRejected() throws Exception {
        authService.setMaxUsers(1);

        mockMvc.perform(post("/api/auth/register")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"email\":\"cap1@example.com\",\"password\":\"Str0ngPass!123\",\"workspaceName\":\"WS1\"}"))
                .andExpect(status().isCreated());

        mockMvc.perform(post("/api/auth/register")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"email\":\"cap2@example.com\",\"password\":\"Str0ngPass!123\",\"workspaceName\":\"WS2\"}"))
                .andExpect(status().isForbidden());
    }

    @Test
    void registerHourlyIpCapRejected() throws Exception {
        String ip = "198.51.100.10";
        for (int i = 1; i <= 20; i++) {
            mockMvc.perform(post("/api/auth/register")
                            .header("X-Forwarded-For", ip)
                            .contentType(MediaType.APPLICATION_JSON)
                            .content("{\"email\":\"ip" + i + "@example.com\",\"password\":\"Str0ngPass!123\",\"workspaceName\":\"WS\"}"))
                    .andExpect(status().isCreated());
        }

        // 21st registration in the same hour -> 429
        mockMvc.perform(post("/api/auth/register")
                        .header("X-Forwarded-For", ip)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"email\":\"ip21@example.com\",\"password\":\"Str0ngPass!123\",\"workspaceName\":\"WS\"}"))
                .andExpect(status().isTooManyRequests());

        // Advance clock by 61 minutes deterministically (no Thread.sleep) -> allowed again
        authRateLimiter.setClock(Clock.fixed(Instant.parse("2026-12-14T11:01:00Z"), ZoneOffset.UTC));
        mockMvc.perform(post("/api/auth/register")
                        .header("X-Forwarded-For", ip)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"email\":\"ip22@example.com\",\"password\":\"Str0ngPass!123\",\"workspaceName\":\"WS\"}"))
                .andExpect(status().isCreated());
    }

    @Test
    void realClientIpUsedFromForwardedForHeader() throws Exception {
        authRateLimiter.setRateLimitPerMinute(2);

        // Two requests from client IP A via X-Forwarded-For
        for (int i = 0; i < 2; i++) {
            mockMvc.perform(post("/api/auth/forgot-password")
                            .header("X-Forwarded-For", "203.0.113.1")
                            .contentType(MediaType.APPLICATION_JSON)
                            .content("{\"email\":\"nobody@example.com\"}"))
                    .andExpect(status().isNoContent());
        }

        // 3rd request from IP A -> 429
        mockMvc.perform(post("/api/auth/forgot-password")
                        .header("X-Forwarded-For", "203.0.113.1")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"email\":\"nobody@example.com\"}"))
                .andExpect(status().isTooManyRequests());

        // Request from IP B still succeeds (proving limiter keys on X-Forwarded-For, not proxy remoteAddr)
        mockMvc.perform(post("/api/auth/forgot-password")
                        .header("X-Forwarded-For", "203.0.113.2")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"email\":\"nobody@example.com\"}"))
                .andExpect(status().isNoContent());
    }

    @Test
    void loginThrottledByIpBeforeAccountLockout() throws Exception {
        mockMvc.perform(post("/api/auth/register")
                        .header("X-Forwarded-For", "203.0.113.99")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"email\":\"victim@example.com\",\"password\":\"Str0ngPass!123\",\"workspaceName\":\"WS\"}"))
                .andExpect(status().isCreated());

        // Attacker makes 6 wrong-password attempts from 198.51.100.77 (first 4 return 401, then 429)
        for (int i = 0; i < 6; i++) {
            mockMvc.perform(post("/api/auth/login")
                            .header("X-Forwarded-For", "198.51.100.77")
                            .contentType(MediaType.APPLICATION_JSON)
                            .content("{\"email\":\"victim@example.com\",\"password\":\"WrongPass!123\"}"))
                    .andExpect(i < 4 ? status().isUnauthorized() : status().isTooManyRequests());
        }

        // Account must NOT be locked (throttled at 4 < 5 lockout threshold)
        User victim = userRepository.findByEmail("victim@example.com").orElseThrow();
        assertTrue(victim.getFailedAttempts() < 5, "Account should not lock before IP throttle kicks in");
        assertNull(victim.getLockedUntil());

        // Victim can still log in from another IP
        mockMvc.perform(post("/api/auth/login")
                        .header("X-Forwarded-For", "203.0.113.99")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"email\":\"victim@example.com\",\"password\":\"Str0ngPass!123\"}"))
                .andExpect(status().isOk());
    }
}
