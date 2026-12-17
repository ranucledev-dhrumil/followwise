package com.followwise.billing;

import com.followwise.AbstractIntegrationTest;
import com.followwise.TestDbHelper;
import com.followwise.identity.User;
import com.followwise.identity.UserRepository;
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

import javax.sql.DataSource;
import java.time.Instant;
import java.util.UUID;

import static org.hamcrest.Matchers.containsString;
import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@AutoConfigureMockMvc
class BillingApiTest extends AbstractIntegrationTest {

    @Autowired private MockMvc mockMvc;
    @Autowired private UserRepository userRepository;
    @Autowired private WorkspaceRepository workspaceRepository;
    @Autowired private MembershipRepository membershipRepository;
    @Autowired private TokenService tokenService;
    @Autowired private JdbcClient jdbcClient;
    @Autowired private DataSource dataSource;

    private UUID wsId;
    private String ownerToken;
    private String staffToken;
    private String outsiderToken;

    @BeforeEach
    void setUp() {
        TestDbHelper.cleanDatabase(dataSource);
        Instant now = Instant.now();

        User owner = new User(UUID.randomUUID(), "bill-owner@example.com", "hash", now);
        owner.setEmailVerifiedAt(now);
        userRepository.save(owner);

        User staff = new User(UUID.randomUUID(), "bill-staff@example.com", "hash", now);
        staff.setEmailVerifiedAt(now);
        userRepository.save(staff);

        User outsider = new User(UUID.randomUUID(), "bill-outsider@example.com", "hash", now);
        outsider.setEmailVerifiedAt(now);
        userRepository.save(outsider);

        Workspace ws = new Workspace(UUID.randomUUID(), "Billing WS", now);
        workspaceRepository.save(ws);
        wsId = ws.getId();

        membershipRepository.save(new Membership(UUID.randomUUID(), owner.getId(), wsId, Role.OWNER, now));
        membershipRepository.save(new Membership(UUID.randomUUID(), staff.getId(), wsId, Role.STAFF, now));

        ownerToken = tokenService.issueAccessToken(owner.getId(), now);
        staffToken = tokenService.issueAccessToken(staff.getId(), now);
        outsiderToken = tokenService.issueAccessToken(outsider.getId(), now);
    }

    @Test
    void ownerCanViewBillingAndStaffIsForbidden() throws Exception {
        mockMvc.perform(get("/api/workspaces/" + wsId + "/billing")
                        .header("Authorization", "Bearer " + ownerToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.planTier").value("FREE"))
                .andExpect(jsonPath("$.billingStatus").value("NONE"))
                .andExpect(jsonPath("$.provider").value("stub"))
                .andExpect(jsonPath("$.maxActiveApps").value(5))
                .andExpect(jsonPath("$.activeAppsCount").value(0))
                .andExpect(jsonPath("$.portalAvailable").value(false));

        mockMvc.perform(post("/api/workspaces/" + wsId + "/billing/checkout")
                        .header("Authorization", "Bearer " + ownerToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.url", containsString("stub-checkout")));

        mockMvc.perform(post("/api/workspaces/" + wsId + "/billing/portal")
                        .header("Authorization", "Bearer " + ownerToken))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.type").value("billing_not_configured"));

        mockMvc.perform(get("/api/workspaces/" + wsId + "/billing")
                        .header("Authorization", "Bearer " + staffToken))
                .andExpect(status().isForbidden());

        mockMvc.perform(post("/api/workspaces/" + wsId + "/billing/checkout")
                        .header("Authorization", "Bearer " + staffToken))
                .andExpect(status().isForbidden());

        mockMvc.perform(get("/api/workspaces/" + wsId + "/billing")
                        .header("Authorization", "Bearer " + outsiderToken))
                .andExpect(status().isNotFound());
    }

    @Test
    void webhookUpgradesWorkspaceToProAndAllowsMoreThanFiveApps() throws Exception {
        for (int i = 1; i <= 5; i++) {
            mockMvc.perform(post("/api/workspaces/" + wsId + "/apps")
                            .header("Authorization", "Bearer " + ownerToken)
                            .contentType(MediaType.APPLICATION_JSON)
                            .content("{\"templateKey\":\"rental-property-manager\",\"name\":\"App " + i + "\"}"))
                    .andExpect(status().isCreated());
        }

        // 6th app on FREE fails with 409 limit_exceeded
        mockMvc.perform(post("/api/workspaces/" + wsId + "/apps")
                        .header("Authorization", "Bearer " + ownerToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"templateKey\":\"rental-property-manager\",\"name\":\"App 6\"}"))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.type").value("limit_exceeded"));

        String webhookPayload = """
                {
                  "externalEventId": "evt_upgrade_1",
                  "workspaceId": "%s",
                  "eventType": "checkout.session.completed",
                  "planTier": "PRO",
                  "billingStatus": "ACTIVE",
                  "customerId": "cus_stub_1",
                  "subscriptionId": "sub_stub_1",
                  "currentPeriodEnd": "2027-01-17T00:00:00Z"
                }
                """.formatted(wsId);

        mockMvc.perform(post("/api/billing/webhook")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(webhookPayload))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.received").value(true))
                .andExpect(jsonPath("$.duplicate").value(false));

        mockMvc.perform(get("/api/workspaces/" + wsId + "/billing")
                        .header("Authorization", "Bearer " + ownerToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.planTier").value("PRO"))
                .andExpect(jsonPath("$.billingStatus").value("ACTIVE"))
                .andExpect(jsonPath("$.maxActiveApps").value(25))
                .andExpect(jsonPath("$.activeAppsCount").value(5))
                .andExpect(jsonPath("$.portalAvailable").value(true));

        mockMvc.perform(post("/api/workspaces/" + wsId + "/billing/portal")
                        .header("Authorization", "Bearer " + ownerToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.url", containsString("stub-portal")));

        // 6th app on PRO now succeeds
        mockMvc.perform(post("/api/workspaces/" + wsId + "/apps")
                        .header("Authorization", "Bearer " + ownerToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"templateKey\":\"tutor-class-manager\",\"name\":\"App 6\"}"))
                .andExpect(status().isCreated());
    }

    @Test
    void duplicateBillingWebhookIsIdempotent() throws Exception {
        String webhookPayload = """
                {
                  "externalEventId": "evt_dup_1",
                  "workspaceId": "%s",
                  "eventType": "checkout.session.completed",
                  "planTier": "PRO",
                  "billingStatus": "ACTIVE",
                  "customerId": "cus_dup_1",
                  "subscriptionId": "sub_dup_1"
                }
                """.formatted(wsId);

        mockMvc.perform(post("/api/billing/webhook")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(webhookPayload))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.received").value(true))
                .andExpect(jsonPath("$.duplicate").value(false));

        mockMvc.perform(post("/api/billing/webhook")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(webhookPayload))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.received").value(true))
                .andExpect(jsonPath("$.duplicate").value(true));

        int eventCount = jdbcClient.sql("SELECT count(*) FROM billing_events WHERE external_event_id = 'evt_dup_1'")
                .query(Integer.class)
                .single();
        assertEquals(1, eventCount);

        int auditCount = jdbcClient.sql("SELECT count(*) FROM audit_events WHERE workspace_id = :wid AND action = 'BILLING_PLAN_UPDATED'")
                .param("wid", wsId)
                .query(Integer.class)
                .single();
        assertEquals(1, auditCount);
    }
}
