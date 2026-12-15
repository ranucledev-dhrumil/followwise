package com.followwise.audit;

import com.followwise.AbstractIntegrationTest;
import com.followwise.TestDbHelper;
import com.followwise.app.AppPayloadParser;
import com.followwise.app.AppResponse;
import com.followwise.app.AppService;
import com.followwise.identity.User;
import com.followwise.identity.UserRepository;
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
import org.springframework.test.web.servlet.MockMvc;
import tools.jackson.databind.json.JsonMapper;
import tools.jackson.databind.node.ObjectNode;

import javax.sql.DataSource;
import java.time.Instant;
import java.util.List;
import java.util.UUID;

import static org.junit.jupiter.api.Assertions.*;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@AutoConfigureMockMvc
class AuditEventTest extends AbstractIntegrationTest {

    @Autowired private MockMvc mockMvc;
    @Autowired private UserRepository userRepository;
    @Autowired private WorkspaceRepository workspaceRepository;
    @Autowired private MembershipRepository membershipRepository;
    @Autowired private TokenService tokenService;
    @Autowired private AppService appService;
    @Autowired private PartyService partyService;
    @Autowired private AuditEventStore auditEventStore;
    @Autowired private DataSource dataSource;

    private final JsonMapper jsonMapper = JsonMapper.builder().build();

    private UUID workspaceId;
    private UUID appId;
    private UUID ownerId;
    private String ownerToken;
    private AppResponse app;

    @BeforeEach
    void setUp() {
        TestDbHelper.cleanDatabase(dataSource);
        Instant now = Instant.now();
        ownerId = UUID.randomUUID();
        User owner = new User(ownerId, "gate-audit@example.com", "hash", now);
        owner.setEmailVerifiedAt(now);
        userRepository.save(owner);

        Workspace ws = new Workspace(UUID.randomUUID(), "Gate Audit WS", now);
        workspaceRepository.save(ws);
        workspaceId = ws.getId();
        membershipRepository.save(new Membership(UUID.randomUUID(), ownerId, workspaceId, Role.OWNER, now));
        ownerToken = tokenService.issueAccessToken(ownerId, now);

        app = appService.createApp(workspaceId, ownerId,
                new AppPayloadParser.ParsedCreateAppRequest("rental-property-manager", "Gate Rentals", "UTC"));
        appId = app.id();
    }

    @Test
    void enablingRemindersWritesOneEventWithActor() throws Exception {
        mockMvc.perform(post("/api/workspaces/" + workspaceId + "/apps/" + appId + "/reminders/enable")
                        .header("Authorization", "Bearer " + ownerToken))
                .andExpect(status().isOk());

        List<AuditEventStore.AuditEventRecord> events = auditEventStore.findByWorkspaceAndApp(workspaceId, appId);
        assertEquals(1, events.size());
        assertEquals(AuditEventStore.REMINDERS_ENABLED, events.get(0).action());
        assertEquals(ownerId, events.get(0).actorUserId());
        assertEquals(appId, events.get(0).subjectId());
        assertNotNull(events.get(0).createdAt());
    }

    @Test
    void archiveAndDefinitionChangeWriteEvents() throws Exception {
        PartyResponse party = partyService.createParty(workspaceId, appId, ownerId, "tenant",
                jsonMapper.readTree("""
                        {
                          "name": "Gate Tenant",
                          "email": "gt@example.com",
                          "monthly_rent": 100000,
                          "due_day": 1,
                          "lease_start": "2026-01-01",
                          "lease_end": "2026-12-31"
                        }
                        """));

        partyService.archiveParty(workspaceId, appId, party.id(), ownerId);

        ObjectNode updatedDef = (ObjectNode) app.definition().deepCopy();
        updatedDef.put("name", "Gate Rentals v2");
        appService.putDefinition(workspaceId, appId, ownerId,
                new AppPayloadParser.ParsedPutDefinitionRequest(app.currentVersion(), updatedDef, "rename"));

        appService.archiveApp(workspaceId, appId, ownerId);

        List<AuditEventStore.AuditEventRecord> events = auditEventStore.findByWorkspaceAndApp(workspaceId, appId);
        assertEquals(3, events.size());
        assertEquals(AuditEventStore.PARTY_ARCHIVED, events.get(0).action());
        assertEquals(AuditEventStore.DEFINITION_UPDATED, events.get(1).action());
        assertEquals(AuditEventStore.APP_ARCHIVED, events.get(2).action());
        assertTrue(events.stream().allMatch(e -> ownerId.equals(e.actorUserId())));
    }
}
