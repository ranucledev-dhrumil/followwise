package com.followwise.identity;

import com.followwise.security.TokenService;
import jakarta.servlet.http.Cookie;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import jakarta.validation.Valid;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseCookie;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.Arrays;
import java.util.UUID;

@RestController
@RequestMapping("/api/auth")
public class AuthController {

    private final AuthService authService;
    private final TokenService tokenService;
    private final AuthRateLimiter authRateLimiter;

    public AuthController(AuthService authService, TokenService tokenService, AuthRateLimiter authRateLimiter) {
        this.authService = authService;
        this.tokenService = tokenService;
        this.authRateLimiter = authRateLimiter;
    }

    @PostMapping("/register")
    public ResponseEntity<AuthResponse> register(@Valid @RequestBody RegisterRequest request,
                                                 HttpServletRequest httpRequest,
                                                 HttpServletResponse response) {
        AuthResult result = authService.register(request, resolveClientIp(httpRequest));
        ResponseCookie cookie = tokenService.createRefreshCookie(result.rawRefreshToken());
        response.addHeader(HttpHeaders.SET_COOKIE, cookie.toString());
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(new AuthResponse(result.accessToken(), result.userId(), result.email()));
    }

    @PostMapping("/login")
    public ResponseEntity<AuthResponse> login(@Valid @RequestBody LoginRequest request,
                                              HttpServletRequest httpRequest,
                                              HttpServletResponse response) {
        AuthResult result = authService.login(request, resolveClientIp(httpRequest));
        ResponseCookie cookie = tokenService.createRefreshCookie(result.rawRefreshToken());
        response.addHeader(HttpHeaders.SET_COOKIE, cookie.toString());
        return ResponseEntity.ok(new AuthResponse(result.accessToken(), result.userId(), result.email()));
    }

    @PostMapping("/refresh")
    public ResponseEntity<AuthResponse> refresh(HttpServletRequest request, HttpServletResponse response) {
        authRateLimiter.checkAuthBurst(resolveClientIp(request));
        String rawRefreshToken = extractCookie(request, "refreshToken");
        AuthResult result = authService.refresh(rawRefreshToken);
        ResponseCookie cookie = tokenService.createRefreshCookie(result.rawRefreshToken());
        response.addHeader(HttpHeaders.SET_COOKIE, cookie.toString());
        return ResponseEntity.ok(new AuthResponse(result.accessToken(), result.userId(), null));
    }

    @PostMapping("/logout")
    public ResponseEntity<Void> logout(HttpServletRequest request, HttpServletResponse response) {
        authRateLimiter.checkAuthBurst(resolveClientIp(request));
        String rawRefreshToken = extractCookie(request, "refreshToken");
        authService.logout(rawRefreshToken);
        ResponseCookie cookie = tokenService.clearRefreshCookie();
        response.addHeader(HttpHeaders.SET_COOKIE, cookie.toString());
        return ResponseEntity.noContent().build();
    }

    @PostMapping("/verify-email")
    public ResponseEntity<Void> verifyEmail(@RequestBody VerifyEmailRequest request, HttpServletRequest httpRequest) {
        authRateLimiter.checkAuthBurst(resolveClientIp(httpRequest));
        authService.verifyEmail(request != null ? request.token() : null);
        return ResponseEntity.ok().build();
    }

    @PostMapping("/resend-verification")
    public ResponseEntity<Void> resendVerification(@AuthenticationPrincipal Jwt jwt, HttpServletRequest httpRequest) {
        authRateLimiter.checkAuthBurst(resolveClientIp(httpRequest));
        UUID userId = UUID.fromString(jwt.getSubject());
        authService.resendVerification(userId);
        return ResponseEntity.noContent().build();
    }

    @PostMapping("/forgot-password")
    public ResponseEntity<Void> forgotPassword(@RequestBody ForgotPasswordRequest request, HttpServletRequest httpRequest) {
        authRateLimiter.checkAuthBurst(resolveClientIp(httpRequest));
        authService.forgotPassword(request != null ? request.email() : null);
        return ResponseEntity.noContent().build();
    }

    @PostMapping("/reset-password")
    public ResponseEntity<Void> resetPassword(@RequestBody ResetPasswordRequest request, HttpServletRequest httpRequest) {
        authRateLimiter.checkAuthBurst(resolveClientIp(httpRequest));
        authService.resetPassword(request != null ? request.token() : null, request != null ? request.newPassword() : null);
        return ResponseEntity.ok().build();
    }

    private String resolveClientIp(HttpServletRequest request) {
        String remoteAddr = request.getRemoteAddr();
        if ("127.0.0.1".equals(remoteAddr) || "::1".equals(remoteAddr) || "0:0:0:0:0:0:0:1".equals(remoteAddr)) {
            String xff = request.getHeader("X-Forwarded-For");
            if (xff != null && !xff.isBlank()) {
                String first = xff.split(",")[0].trim();
                if (!first.isEmpty()) {
                    return first;
                }
            }
        }
        return remoteAddr;
    }

    private String extractCookie(HttpServletRequest request, String name) {
        if (request.getCookies() == null) {
            return null;
        }
        return Arrays.stream(request.getCookies())
                .filter(c -> name.equals(c.getName()))
                .map(Cookie::getValue)
                .findFirst()
                .orElse(null);
    }
}
