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

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@AutoConfigureMockMvc
class SignupGateTest extends AbstractIntegrationTest {

    @Autowired private MockMvc mockMvc;
    @Autowired private AuthService authService;
    @Autowired private AuthRateLimiter authRateLimiter;
    @Autowired private DataSource dataSource;

    @BeforeEach
    void setUp() {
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
    void registrationRejectedWithoutValidInviteCode() throws Exception {
        authService.setSignupInviteRequired(true);
        authService.setSignupInviteCodes("gate-alpha,gate-beta");

        mockMvc.perform(post("/api/auth/register")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"email\":\"g1@example.com\",\"password\":\"Str0ngPass!123\",\"workspaceName\":\"WS1\"}"))
                .andExpect(status().isForbidden());

        mockMvc.perform(post("/api/auth/register")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"email\":\"g1@example.com\",\"password\":\"Str0ngPass!123\",\"workspaceName\":\"WS1\",\"inviteCode\":\"wrong\"}"))
                .andExpect(status().isForbidden());

        mockMvc.perform(post("/api/auth/register")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"email\":\"g1@example.com\",\"password\":\"Str0ngPass!123\",\"workspaceName\":\"WS1\",\"inviteCode\":\"gate-beta\"}"))
                .andExpect(status().isCreated());
    }

    @Test
    void registrationDisabledWhenNoInviteCodesConfigured() throws Exception {
        authService.setSignupInviteRequired(true);
        authService.setSignupInviteCodes("");

        mockMvc.perform(post("/api/auth/register")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"email\":\"nocode@example.com\",\"password\":\"Str0ngPass!123\",\"workspaceName\":\"WS1\",\"inviteCode\":\"anything\"}"))
                .andExpect(status().isForbidden());
    }

    @Test
    void globalUserCapEnforced() throws Exception {
        authService.setMaxUsers(1);

        mockMvc.perform(post("/api/auth/register")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"email\":\"cap-first@example.com\",\"password\":\"Str0ngPass!123\",\"workspaceName\":\"WS1\"}"))
                .andExpect(status().isCreated());

        mockMvc.perform(post("/api/auth/register")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"email\":\"cap-second@example.com\",\"password\":\"Str0ngPass!123\",\"workspaceName\":\"WS2\"}"))
                .andExpect(status().isForbidden());
    }

    @Test
    void hourlyRegistrationCapEnforced() throws Exception {
        String ip = "198.51.100.42";
        for (int i = 1; i <= 20; i++) {
            mockMvc.perform(post("/api/auth/register")
                            .with(req -> {
                                req.setRemoteAddr(ip);
                                return req;
                            })
                            .contentType(MediaType.APPLICATION_JSON)
                            .content("{\"email\":\"hr" + i + "@example.com\",\"password\":\"Str0ngPass!123\",\"workspaceName\":\"WS" + i + "\"}"))
                    .andExpect(status().isCreated());
        }

        mockMvc.perform(post("/api/auth/register")
                        .with(req -> {
                            req.setRemoteAddr(ip);
                            return req;
                        })
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"email\":\"hr21@example.com\",\"password\":\"Str0ngPass!123\",\"workspaceName\":\"WS21\"}"))
                .andExpect(status().isTooManyRequests());
    }
}
