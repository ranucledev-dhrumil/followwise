package com.followwise.app;

import com.followwise.identity.InvalidCredentialsException;
import com.followwise.identity.RateLimitExceededException;
import com.followwise.party.PartyNotFoundException;
import io.sentry.Hint;
import io.sentry.SentryEvent;
import io.sentry.protocol.Request;
import io.sentry.protocol.User;
import org.junit.jupiter.api.Test;
import org.springframework.http.HttpStatus;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.web.server.ResponseStatusException;

import java.util.HashMap;
import java.util.Map;

import static org.junit.jupiter.api.Assertions.*;

class SentryConfigTest {

    @Test
    void sentryBeforeSendStripsSensitiveHeadersAndUserPii() {
        SentryEvent event = new SentryEvent(new RuntimeException("Database connection failed"));
        User user = new User();
        user.setEmail("owner@example.com");
        user.setIpAddress("203.0.113.10");
        event.setUser(user);

        Request request = new Request();
        Map<String, String> headers = new HashMap<>();
        headers.put("Authorization", "Bearer secret-jwt");
        headers.put("cookie", "refreshToken=secret");
        headers.put("Set-Cookie", "refreshToken=secret");
        headers.put("X-Request-Id", "req-123");
        request.setHeaders(headers);
        request.setCookies("refreshToken=secret");
        event.setRequest(request);

        SentryEvent result = SentryConfig.scrubAndFilterEvent(event, new Hint());
        assertNotNull(result);
        assertNull(result.getUser(), "User PII must be stripped");
        assertNotNull(result.getRequest());
        assertNull(result.getRequest().getCookies(), "Request cookies must be stripped");
        assertFalse(result.getRequest().getHeaders().containsKey("Authorization"));
        assertFalse(result.getRequest().getHeaders().containsKey("cookie"));
        assertFalse(result.getRequest().getHeaders().containsKey("Set-Cookie"));
        assertEquals("req-123", result.getRequest().getHeaders().get("X-Request-Id"));
    }

    @Test
    void sentryBeforeSendDropsExpectedClientExceptionsButKeepsServerErrors() {
        assertNull(SentryConfig.scrubAndFilterEvent(
                new SentryEvent(new ResponseStatusException(HttpStatus.BAD_REQUEST, "bad")), new Hint()));
        assertNull(SentryConfig.scrubAndFilterEvent(
                new SentryEvent(new AccessDeniedException("denied")), new Hint()));
        assertNull(SentryConfig.scrubAndFilterEvent(
                new SentryEvent(new AppBadRequestException("invalid")), new Hint()));
        assertNull(SentryConfig.scrubAndFilterEvent(
                new SentryEvent(new AppConflictException("stale_version", "conflict")), new Hint()));
        assertNull(SentryConfig.scrubAndFilterEvent(
                new SentryEvent(new PartyNotFoundException("not found")), new Hint()));
        assertNull(SentryConfig.scrubAndFilterEvent(
                new SentryEvent(new InvalidCredentialsException()), new Hint()));
        assertNull(SentryConfig.scrubAndFilterEvent(
                new SentryEvent(new RateLimitExceededException("too many", 60)), new Hint()));

        SentryEvent serverError = new SentryEvent(new IllegalStateException("Unexpected failure"));
        assertNotNull(SentryConfig.scrubAndFilterEvent(serverError, new Hint()));

        SentryEvent status500 = new SentryEvent(new ResponseStatusException(HttpStatus.INTERNAL_SERVER_ERROR, "boom"));
        assertNotNull(SentryConfig.scrubAndFilterEvent(status500, new Hint()));
    }
}
