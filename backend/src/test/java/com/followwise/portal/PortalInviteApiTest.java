package com.followwise.portal;

import com.followwise.AbstractIntegrationTest;
import com.followwise.TestDbHelper;
import com.followwise.app.AppPayloadParser;
import com.followwise.app.AppResponse;
import com.followwise.app.AppService;
import com.followwise.audit.AuditEventStore;
import com.followwise.identity.User;
import com.followwise.identity.UserRepository;
import com.followwise.outbox.OutboxRepository;
import com.followwise.party.PartyResponse;
import com.followwise.party.PartyService;
import com.followwise.security.TokenService;
import com.followwise.workspace.Membership;
import com.followwise.workspace.MembershipRepository;
import com.followwise.workspace.Role;
import com.followwise.workspace.Workspace;
import com.followwise.workspace.WorkspaceRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.test.web.servlet.MockMvc;
import tools.jackson.databind.json.JsonMapper;

import javax.sql.DataSource;
import java.sql.Timestamp;
import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.UUID;

import static org.junit.jupiter.api.Assertions.*;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@AutoConfigureMockMvc
class PortalInviteApiTest extends AbstractIntegrationTest {

    @Autowired private MockMvc mockMvc;
    @Autowired private UserRepository userRepository;
    @Autowired private WorkspaceRepository workspaceRepository;
    @Autowired private MembershipRepository membershipRepository;
    @Autowired private TokenService tokenService;
    @Autowired private AppService appService;
    @Autowired private PartyService partyService;
    @Autowired private OutboxRepository outboxRepository;
    @Autowired private AuditEventStore auditEventStore;
    @Autowired private JdbcClient jdbcClient;
    @Autowired private DataSource dataSource;

    private final JsonMapper jsonMapper = JsonMapper.builder().build();

    private UUID wsId;
    private UUID appId;
    private UUID partyId;
    private String ownerToken;
    private String staffToken;

    @BeforeEach
    void setUp() throws Exception {
        TestDbHelper.cleanDatabase(dataSource);
        Instant now = Instant.now();

        UUID ownerId = UUID.randomUUID();
        UUID staffId = UUID.randomUUID();

        User owner = new User(ownerId, "pinv-owner@example.com", "hash", now);
        owner.setEmailVerifiedAt(now);
        userRepository.save(owner);

        User staff = new User(staffId, "pinv-staff@example.com", "hash", now);
        staff.setEmailVerifiedAt(now);
        userRepository.save(staff);

        Workspace ws = new Workspace(UUID.randomUUID(), "Portal Invite WS", now);
        workspaceRepository.save(ws);
        wsId = ws.getId();

        membershipRepository.save(new Membership(UUID.randomUUID(), ownerId, wsId, Role.OWNER, now));
        membershipRepository.save(new Membership(UUID.randomUUID(), staffId, wsId, Role.STAFF, now));

        ownerToken = tokenService.issueAccessToken(ownerId, now);
        staffToken = tokenService.issueAccessToken(staffId, now);

        AppResponse app = appService.createApp(wsId, ownerId,
                new AppPayloadParser.ParsedCreateAppRequest("rental-property-manager", "Portal Rentals", "UTC"));
        appId = app.id();

        PartyResponse party = partyService.createParty(wsId, appId, ownerId, "tenant",
                jsonMapper.readTree("""
                        {
                          "name": "Alice Tenant",
                          "email": "alice.tenant@example.com",
                          "monthly_rent": 120000,
                          "due_day": 1,
                          "lease_start": "2026-01-01",
                          "lease_end": "2026-12-31"
                        }
                        """));
        partyId = party.id();
    }

    @Test
    void ownerCanInviteAndUserCanAcceptPortalInvite() throws Exception {
        mockMvc.perform(post("/api/workspaces/" + wsId + "/apps/" + appId + "/parties/" + partyId + "/portal-invite")
                        .header("Authorization", "Bearer " + ownerToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{}"))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.emailMasked").value("a***@example.com"));

        mockMvc.perform(get("/api/workspaces/" + wsId + "/apps/" + appId + "/parties/" + partyId + "/portal-status")
                        .header("Authorization", "Bearer " + ownerToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.linked").value(false))
                .andExpect(jsonPath("$.pendingInvite").value(true));

        String rawToken = extractTokenFromLatestOutbox();

        mockMvc.perform(get("/api/auth/portal-invite").param("token", rawToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.partyDisplayName").value("Alice Tenant"))
                .andExpect(jsonPath("$.appName").value("Portal Rentals"))
                .andExpect(jsonPath("$.existingAccount").value(false));

        mockMvc.perform(post("/api/auth/portal-accept")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"token\":\"" + rawToken + "\",\"password\":\"Str0ngPass!123\",\"termsAccepted\":true}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.accessToken").isNotEmpty())
                .andExpect(jsonPath("$.email").value("alice.tenant@example.com"));

        mockMvc.perform(get("/api/workspaces/" + wsId + "/apps/" + appId + "/parties/" + partyId + "/portal-status")
                        .header("Authorization", "Bearer " + ownerToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.linked").value(true))
                .andExpect(jsonPath("$.pendingInvite").value(false));

        assertTrue(auditEventStore.findByWorkspaceAndApp(wsId, appId).stream()
                .anyMatch(e -> PortalService.ACTION_PORTAL_INVITED.equals(e.action())));

        // Single-use: second accept fails with 400
        mockMvc.perform(post("/api/auth/portal-accept")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"token\":\"" + rawToken + "\",\"password\":\"Str0ngPass!123\",\"termsAccepted\":true}"))
                .andExpect(status().isBadRequest());
    }

    @Test
    void staffCannotInviteOrRevokePortalAccess() throws Exception {
        mockMvc.perform(post("/api/workspaces/" + wsId + "/apps/" + appId + "/parties/" + partyId + "/portal-invite")
                        .header("Authorization", "Bearer " + staffToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{}"))
                .andExpect(status().isForbidden());

        mockMvc.perform(delete("/api/workspaces/" + wsId + "/apps/" + appId + "/parties/" + partyId + "/portal-access")
                        .header("Authorization", "Bearer " + staffToken))
                .andExpect(status().isForbidden());
    }

    @Test
    void expiredOrRevokedPortalInviteRejected() throws Exception {
        mockMvc.perform(post("/api/workspaces/" + wsId + "/apps/" + appId + "/parties/" + partyId + "/portal-invite")
                        .header("Authorization", "Bearer " + ownerToken))
                .andExpect(status().isCreated());
        String token1 = extractTokenFromLatestOutbox();

        // Issuing a second invite revokes the first
        mockMvc.perform(post("/api/workspaces/" + wsId + "/apps/" + appId + "/parties/" + partyId + "/portal-invite")
                        .header("Authorization", "Bearer " + ownerToken))
                .andExpect(status().isCreated());
        String token2 = extractTokenFromLatestOutbox();

        mockMvc.perform(get("/api/auth/portal-invite").param("token", token1))
                .andExpect(status().isBadRequest());

        // Expire token2 in DB
        jdbcClient.sql("UPDATE portal_invites SET expires_at = :past WHERE party_id = :pid AND revoked_at IS NULL")
                .param("past", Timestamp.from(Instant.now().minus(1, ChronoUnit.DAYS)))
                .param("pid", partyId)
                .update();

        mockMvc.perform(post("/api/auth/portal-accept")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"token\":\"" + token2 + "\",\"password\":\"Str0ngPass!123\",\"termsAccepted\":true}"))
                .andExpect(status().isBadRequest());
    }

    @Test
    void ownerCanRevokePortalAccess() throws Exception {
        mockMvc.perform(post("/api/workspaces/" + wsId + "/apps/" + appId + "/parties/" + partyId + "/portal-invite")
                        .header("Authorization", "Bearer " + ownerToken))
                .andExpect(status().isCreated());
        String rawToken = extractTokenFromLatestOutbox();

        mockMvc.perform(post("/api/auth/portal-accept")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"token\":\"" + rawToken + "\",\"password\":\"Str0ngPass!123\",\"termsAccepted\":true}"))
                .andExpect(status().isOk());

        mockMvc.perform(delete("/api/workspaces/" + wsId + "/apps/" + appId + "/parties/" + partyId + "/portal-access")
                        .header("Authorization", "Bearer " + ownerToken))
                .andExpect(status().isNoContent());

        mockMvc.perform(get("/api/workspaces/" + wsId + "/apps/" + appId + "/parties/" + partyId + "/portal-status")
                        .header("Authorization", "Bearer " + ownerToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.linked").value(false))
                .andExpect(jsonPath("$.pendingInvite").value(false));

        assertTrue(auditEventStore.findByWorkspaceAndApp(wsId, appId).stream()
                .anyMatch(e -> PortalService.ACTION_PORTAL_REVOKED.equals(e.action())));
    }

    private String extractTokenFromLatestOutbox() {
        var items = outboxRepository.findAll();
        var latest = items.get(items.size() - 1);
        String body = latest.getBodyText();
        int idx = body.indexOf("token=");
        assertTrue(idx > 0, "Expected token= in outbox body");
        return body.substring(idx + "token=".length()).trim();
    }
}
