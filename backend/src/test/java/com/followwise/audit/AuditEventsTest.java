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
import org.springframework.dao.DataAccessException;
import org.springframework.jdbc.core.simple.JdbcClient;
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
class AuditEventsTest extends AbstractIntegrationTest {

    @Autowired private MockMvc mockMvc;
    @Autowired private UserRepository userRepository;
    @Autowired private WorkspaceRepository workspaceRepository;
    @Autowired private MembershipRepository membershipRepository;
    @Autowired private TokenService tokenService;
    @Autowired private AppService appService;
    @Autowired private PartyService partyService;
    @Autowired private AuditEventStore auditEventStore;
    @Autowired private JdbcClient jdbcClient;
    @Autowired private DataSource dataSource;

    private final JsonMapper jsonMapper = JsonMapper.builder().build();

    private UUID workspaceId;
    private UUID appId;
    private UUID ownerId;
    private String ownerToken;
    private AppResponse createdApp;

    @BeforeEach
    void setUp() {
        TestDbHelper.cleanDatabase(dataSource);

        Instant now = Instant.now();
        ownerId = UUID.randomUUID();
        User owner = new User(ownerId, "audit-owner@example.com", "hash", now);
        owner.setEmailVerifiedAt(now);
        userRepository.save(owner);

        Workspace ws = new Workspace(UUID.randomUUID(), "Audit Co", now);
        workspaceRepository.save(ws);
        workspaceId = ws.getId();

        membershipRepository.save(new Membership(UUID.randomUUID(), ownerId, workspaceId, Role.OWNER, now));
        ownerToken = tokenService.issueAccessToken(ownerId, now);

        createdApp = appService.createApp(workspaceId, ownerId,
                new AppPayloadParser.ParsedCreateAppRequest("rental-property-manager", "Audit Rentals", "UTC"));
        appId = createdApp.id();
    }

    @Test
    void enablingAndDisablingRemindersWritesAuditEventWithActor() throws Exception {
        mockMvc.perform(post("/api/workspaces/" + workspaceId + "/apps/" + appId + "/reminders/enable")
                        .header("Authorization", "Bearer " + ownerToken))
                .andExpect(status().isOk());

        List<AuditEventStore.AuditEventRecord> afterEnable = auditEventStore.findByWorkspaceAndApp(workspaceId, appId);
        assertEquals(1, afterEnable.size());
        AuditEventStore.AuditEventRecord enableEvent = afterEnable.get(0);
        assertEquals(AuditEventStore.REMINDERS_ENABLED, enableEvent.action());
        assertEquals(ownerId, enableEvent.actorUserId());
        assertEquals(appId, enableEvent.subjectId());
        assertNotNull(enableEvent.createdAt());

        mockMvc.perform(post("/api/workspaces/" + workspaceId + "/apps/" + appId + "/reminders/disable")
                        .header("Authorization", "Bearer " + ownerToken))
                .andExpect(status().isOk());

        List<AuditEventStore.AuditEventRecord> afterDisable = auditEventStore.findByWorkspaceAndApp(workspaceId, appId);
        assertEquals(2, afterDisable.size());
        AuditEventStore.AuditEventRecord disableEvent = afterDisable.get(1);
        assertEquals(AuditEventStore.REMINDERS_DISABLED, disableEvent.action());
        assertEquals(ownerId, disableEvent.actorUserId());
        assertEquals(appId, disableEvent.subjectId());
        assertNotNull(disableEvent.createdAt());
    }

    @Test
    void archivingAndDefinitionEditsWriteAuditEvents() throws Exception {
        PartyResponse party = partyService.createParty(workspaceId, appId, ownerId, "tenant",
                jsonMapper.readTree("""
                        {
                          "name": "Alice Tenant",
                          "email": "alice@example.com",
                          "monthly_rent": 120000,
                          "due_day": 1,
                          "lease_start": "2026-01-01",
                          "lease_end": "2026-12-31"
                        }
                        """));

        partyService.archiveParty(workspaceId, appId, party.id(), ownerId);
        partyService.restoreParty(workspaceId, appId, party.id(), ownerId);

        ObjectNode updatedDef = (ObjectNode) createdApp.definition().deepCopy();
        updatedDef.put("name", "Audit Rentals v2");
        appService.putDefinition(workspaceId, appId, ownerId,
                new AppPayloadParser.ParsedPutDefinitionRequest(createdApp.currentVersion(), updatedDef, "rename"));

        appService.archiveApp(workspaceId, appId, ownerId);

        List<AuditEventStore.AuditEventRecord> events = auditEventStore.findByWorkspaceAndApp(workspaceId, appId);
        assertEquals(4, events.size());

        assertEquals(AuditEventStore.PARTY_ARCHIVED, events.get(0).action());
        assertEquals(party.id(), events.get(0).subjectId());
        assertEquals(ownerId, events.get(0).actorUserId());

        assertEquals(AuditEventStore.PARTY_RESTORED, events.get(1).action());
        assertEquals(party.id(), events.get(1).subjectId());
        assertEquals(ownerId, events.get(1).actorUserId());

        assertEquals(AuditEventStore.DEFINITION_UPDATED, events.get(2).action());
        assertEquals(appId, events.get(2).subjectId());
        assertEquals(ownerId, events.get(2).actorUserId());

        assertEquals(AuditEventStore.APP_ARCHIVED, events.get(3).action());
        assertEquals(appId, events.get(3).subjectId());
        assertEquals(ownerId, events.get(3).actorUserId());
    }

    @Test
    void auditEventsAreImmutable() {
        UUID eventId = auditEventStore.record(workspaceId, appId, ownerId, AuditEventStore.REMINDERS_ENABLED, appId);

        DataAccessException updateEx = assertThrows(DataAccessException.class, () ->
                jdbcClient.sql("UPDATE audit_events SET action = 'TAMPERED' WHERE id = :id")
                        .param("id", eventId)
                        .update());
        assertTrue(updateEx.getMessage().contains("immutable"));

        DataAccessException deleteEx = assertThrows(DataAccessException.class, () ->
                jdbcClient.sql("DELETE FROM audit_events WHERE id = :id")
                        .param("id", eventId)
                        .update());
        assertTrue(deleteEx.getMessage().contains("immutable"));

        DataAccessException truncateEx = assertThrows(DataAccessException.class, () ->
                jdbcClient.sql("TRUNCATE TABLE audit_events").update());
        assertTrue(truncateEx.getMessage().contains("immutable"));
    }
}
