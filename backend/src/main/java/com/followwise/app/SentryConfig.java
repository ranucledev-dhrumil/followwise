package com.followwise.app;

import io.sentry.Hint;
import io.sentry.SentryEvent;
import io.sentry.SentryOptions;
import io.sentry.protocol.Request;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.http.converter.HttpMessageNotReadableException;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.security.core.AuthenticationException;
import org.springframework.web.bind.MethodArgumentNotValidException;
import org.springframework.web.method.annotation.MethodArgumentTypeMismatchException;
import org.springframework.web.server.ResponseStatusException;

import java.util.HashMap;
import java.util.Locale;
import java.util.Map;
import java.util.Set;

@Configuration
public class SentryConfig {

    private static final Set<String> SENSITIVE_HEADERS = Set.of(
            "authorization",
            "cookie",
            "set-cookie"
    );

    private static final Set<String> DROPPED_CLIENT_EXCEPTION_NAMES = Set.of(
            "ForbiddenException",
            "InvalidCredentialsException",
            "SignupForbiddenException",
            "EmailAlreadyExistsException",
            "InvalidTokenException",
            "RateLimitExceededException"
    );

    @Bean
    public SentryOptions.BeforeSendCallback sentryBeforeSendCallback() {
        return SentryConfig::scrubAndFilterEvent;
    }

    static SentryEvent scrubAndFilterEvent(SentryEvent event, Hint hint) {
        Throwable throwable = event.getThrowable();
        if (isExpectedClientException(throwable)) {
            return null;
        }

        event.setUser(null);

        Request request = event.getRequest();
        if (request != null && request.getHeaders() != null) {
            Map<String, String> sanitized = new HashMap<>();
            for (Map.Entry<String, String> entry : request.getHeaders().entrySet()) {
                if (entry.getKey() != null
                        && !SENSITIVE_HEADERS.contains(entry.getKey().toLowerCase(Locale.ROOT))) {
                    sanitized.put(entry.getKey(), entry.getValue());
                }
            }
            request.setHeaders(sanitized);
            request.setCookies(null);
        }

        return event;
    }

    private static boolean isExpectedClientException(Throwable throwable) {
        Throwable current = throwable;
        while (current != null) {
            if (current instanceof ResponseStatusException rse && rse.getStatusCode().is4xxClientError()) {
                return true;
            }
            if (current instanceof AccessDeniedException
                    || current instanceof AuthenticationException
                    || current instanceof IllegalArgumentException
                    || current instanceof MethodArgumentNotValidException
                    || current instanceof MethodArgumentTypeMismatchException
                    || current instanceof HttpMessageNotReadableException) {
                return true;
            }
            String simpleName = current.getClass().getSimpleName();
            if (simpleName.endsWith("BadRequestException")
                    || simpleName.endsWith("ConflictException")
                    || simpleName.endsWith("NotFoundException")
                    || simpleName.endsWith("ValidationException")
                    || DROPPED_CLIENT_EXCEPTION_NAMES.contains(simpleName)) {
                return true;
            }
            current = current.getCause();
        }
        return false;
    }
}
