package com.followwise.portal;

import com.followwise.identity.AuthResponse;
import com.followwise.identity.AuthResult;
import com.followwise.security.TokenService;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseCookie;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.util.UUID;

@RestController
public class PortalInviteController {

    private final PortalService portalService;
    private final TokenService tokenService;

    public PortalInviteController(PortalService portalService, TokenService tokenService) {
        this.portalService = portalService;
        this.tokenService = tokenService;
    }

    @PostMapping("/api/workspaces/{workspaceId}/apps/{appId}/parties/{partyId}/portal-invite")
    public ResponseEntity<PortalDtos.PortalInviteResponse> invitePortal(
            @PathVariable("workspaceId") UUID workspaceId,
            @PathVariable("appId") UUID appId,
            @PathVariable("partyId") UUID partyId,
            @RequestBody(required = false) PortalDtos.PortalInviteRequest body,
            @AuthenticationPrincipal Jwt jwt
    ) {
        UUID userId = UUID.fromString(jwt.getSubject());
        String email = body != null ? body.email() : null;
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(portalService.invitePortal(workspaceId, appId, partyId, userId, email));
    }

    @GetMapping("/api/workspaces/{workspaceId}/apps/{appId}/parties/{partyId}/portal-status")
    public ResponseEntity<PortalDtos.PortalStatusResponse> getPortalStatus(
            @PathVariable("workspaceId") UUID workspaceId,
            @PathVariable("appId") UUID appId,
            @PathVariable("partyId") UUID partyId,
            @AuthenticationPrincipal Jwt jwt
    ) {
        UUID userId = UUID.fromString(jwt.getSubject());
        return ResponseEntity.ok(portalService.getPortalStatus(workspaceId, appId, partyId, userId));
    }

    @DeleteMapping("/api/workspaces/{workspaceId}/apps/{appId}/parties/{partyId}/portal-access")
    public ResponseEntity<Void> revokePortalAccess(
            @PathVariable("workspaceId") UUID workspaceId,
            @PathVariable("appId") UUID appId,
            @PathVariable("partyId") UUID partyId,
            @AuthenticationPrincipal Jwt jwt
    ) {
        UUID userId = UUID.fromString(jwt.getSubject());
        portalService.revokePortalAccess(workspaceId, appId, partyId, userId);
        return ResponseEntity.noContent().build();
    }

    @GetMapping("/api/auth/portal-invite")
    public ResponseEntity<PortalDtos.PortalInviteInfoResponse> inspectInvite(
            @RequestParam("token") String token
    ) {
        return ResponseEntity.ok(portalService.inspectInvite(token));
    }

    @PostMapping("/api/auth/portal-accept")
    public ResponseEntity<AuthResponse> acceptInvite(
            @RequestBody PortalDtos.PortalAcceptRequest body,
            HttpServletRequest httpRequest,
            HttpServletResponse response
    ) {
        AuthResult result = portalService.acceptInvite(body, resolveClientIp(httpRequest));
        ResponseCookie cookie = tokenService.createRefreshCookie(result.rawRefreshToken());
        response.addHeader(HttpHeaders.SET_COOKIE, cookie.toString());
        return ResponseEntity.ok(new AuthResponse(result.accessToken(), result.userId(), result.email()));
    }

    private static String resolveClientIp(HttpServletRequest request) {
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
}
