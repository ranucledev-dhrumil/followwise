package com.followwise.security;

import com.followwise.AbstractIntegrationTest;
import com.followwise.TestDbHelper;
import com.followwise.identity.User;
import com.followwise.identity.UserRepository;
import com.followwise.workspace.Membership;
import com.followwise.workspace.MembershipRepository;
import com.followwise.workspace.Role;
import com.followwise.workspace.Workspace;
import com.followwise.workspace.WorkspaceRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Qualifier;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.http.HttpMethod;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.request.MockHttpServletRequestBuilder;
import org.springframework.web.bind.annotation.RequestMethod;
import org.springframework.web.servlet.mvc.method.RequestMappingInfo;
import org.springframework.web.servlet.mvc.method.annotation.RequestMappingHandlerMapping;

import javax.sql.DataSource;
import java.time.Instant;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;

import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.request;

@AutoConfigureMockMvc
class EndpointSecurityMatrixTest extends AbstractIntegrationTest {

    private static final Map<String, String> UNAUTHENTICATED_ALLOWLIST = Map.ofEntries(
            Map.entry("/health", "Public lightweight health check without DB access"),
            Map.entry("/api/auth/register", "Public account registration endpoint"),
            Map.entry("/api/auth/login", "Public login endpoint"),
            Map.entry("/api/auth/refresh", "Public refresh-token cookie exchange"),
            Map.entry("/api/auth/logout", "Public logout endpoint clearing session cookie"),
            Map.entry("/api/auth/verify-email", "Public email verification token redemption"),
            Map.entry("/api/auth/forgot-password", "Public password reset request"),
            Map.entry("/api/auth/reset-password", "Public password reset completion"),
            Map.entry("/api/auth/portal-invite", "Public portal invite token inspection"),
            Map.entry("/api/auth/portal-accept", "Public portal invite token acceptance"),
            Map.entry("/api/billing/webhook", "Public billing webhook verified by HMAC-SHA256 provider signature"),
            Map.entry("/error", "Spring Boot default error dispatch endpoint")
    );

    @Autowired private MockMvc mockMvc;
    @Autowired @Qualifier("requestMappingHandlerMapping") private RequestMappingHandlerMapping handlerMapping;
    @Autowired private UserRepository userRepository;
    @Autowired private WorkspaceRepository workspaceRepository;
    @Autowired private MembershipRepository membershipRepository;
    @Autowired private TokenService tokenService;
    @Autowired private DataSource dataSource;

    private UUID ws1Id;
    private String portalUserToken;
    private String nonMemberToken;

    @BeforeEach
    void setUp() {
        TestDbHelper.cleanDatabase(dataSource);
        Instant now = Instant.now();

        UUID portalUserId = UUID.randomUUID();
        UUID nonMemberId = UUID.randomUUID();

        User portalUser = new User(portalUserId, "matrix-portal@example.com", "hash", now);
        portalUser.setEmailVerifiedAt(now);
        userRepository.save(portalUser);

        User nonMember = new User(nonMemberId, "matrix-other@example.com", "hash", now);
        nonMember.setEmailVerifiedAt(now);
        userRepository.save(nonMember);

        Workspace ws1 = new Workspace(UUID.randomUUID(), "Matrix WS 1", now);
        Workspace ws2 = new Workspace(UUID.randomUUID(), "Matrix WS 2", now);
        workspaceRepository.save(ws1);
        workspaceRepository.save(ws2);
        ws1Id = ws1.getId();

        membershipRepository.save(new Membership(UUID.randomUUID(), portalUserId, ws1Id, Role.PORTAL_USER, now));
        membershipRepository.save(new Membership(UUID.randomUUID(), nonMemberId, ws2.getId(), Role.OWNER, now));

        portalUserToken = tokenService.issueAccessToken(portalUserId, now);
        nonMemberToken = tokenService.issueAccessToken(nonMemberId, now);
    }

    @Test
    void everyEndpointRequiresAuthenticationExceptAllowlist() throws Exception {
        List<String> failures = new ArrayList<>();

        for (RequestMappingInfo info : handlerMapping.getHandlerMethods().keySet()) {
            Set<RequestMethod> methods = info.getMethodsCondition().getMethods();
            if (methods.isEmpty()) {
                continue;
            }
            for (String pattern : info.getPatternValues()) {
                if (UNAUTHENTICATED_ALLOWLIST.containsKey(pattern)) {
                    continue;
                }
                for (RequestMethod rm : methods) {
                    String resolved = resolvePath(pattern, UUID.randomUUID());
                    int status = mockMvc.perform(buildRequest(rm, resolved, null))
                            .andReturn().getResponse().getStatus();
                    if (status != 401) {
                        failures.add(rm + " " + pattern + " -> " + status);
                    }
                }
            }
        }

        assertTrue(failures.isEmpty(), "Endpoints accessible without authentication: " + String.join("; ", failures));
    }

    @Test
    void workspaceScopedEndpointsHideOtherWorkspaces() throws Exception {
        List<String> failures = new ArrayList<>();

        for (RequestMappingInfo info : handlerMapping.getHandlerMethods().keySet()) {
            Set<RequestMethod> methods = info.getMethodsCondition().getMethods();
            for (String pattern : info.getPatternValues()) {
                if (!pattern.startsWith("/api/workspaces/{")) {
                    continue;
                }
                for (RequestMethod rm : methods) {
                    String resolved = resolvePath(pattern, ws1Id);
                    int status = mockMvc.perform(buildRequest(rm, resolved, nonMemberToken))
                            .andReturn().getResponse().getStatus();
                    if (status != 404) {
                        failures.add(rm + " " + pattern + " -> " + status);
                    }
                }
            }
        }

        assertTrue(failures.isEmpty(),
                "Workspace-scoped endpoints did not return 404 for non-member: " + String.join("; ", failures));
    }

    @Test
    void portalUserIsForbiddenEverywhereInWorkspaceScope() throws Exception {
        List<String> failures = new ArrayList<>();

        for (RequestMappingInfo info : handlerMapping.getHandlerMethods().keySet()) {
            Set<RequestMethod> methods = info.getMethodsCondition().getMethods();
            for (String pattern : info.getPatternValues()) {
                if (!pattern.startsWith("/api/workspaces/{")) {
                    continue;
                }
                for (RequestMethod rm : methods) {
                    String resolved = resolvePath(pattern, ws1Id);
                    int status = mockMvc.perform(buildRequest(rm, resolved, portalUserToken))
                            .andReturn().getResponse().getStatus();
                    if (status != 403) {
                        failures.add(rm + " " + pattern + " -> " + status);
                    }
                }
            }
        }

        assertTrue(failures.isEmpty(),
                "Workspace-scoped endpoints did not return 403 for PORTAL_USER: " + String.join("; ", failures));
    }

    private MockHttpServletRequestBuilder buildRequest(RequestMethod rm, String path, String bearerToken) {
        MockHttpServletRequestBuilder builder = request(HttpMethod.valueOf(rm.name()), path);
        if (bearerToken != null) {
            builder.header("Authorization", "Bearer " + bearerToken);
        }
        if (rm == RequestMethod.POST || rm == RequestMethod.PUT || rm == RequestMethod.PATCH) {
            if (path.endsWith("/documents")) {
                builder.contentType(MediaType.APPLICATION_PDF).content("%PDF-1.4\n".getBytes());
            } else {
                builder.contentType(MediaType.APPLICATION_JSON).content("{\"expectedVersion\":1}");
            }
        }
        return builder;
    }

    private static String resolvePath(String pattern, UUID workspaceId) {
        String resolved = pattern.replaceFirst("\\{workspaceId}|\\{id}", workspaceId.toString())
                .replace("{version}", "1");
        return resolved.replaceAll("\\{[^/]+}", UUID.randomUUID().toString());
    }
}
