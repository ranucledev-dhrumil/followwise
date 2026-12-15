package com.followwise.workspace;

import com.followwise.AbstractIntegrationTest;
import com.followwise.TestDbHelper;
import com.followwise.app.AppPayloadParser;
import com.followwise.app.AppResponse;
import com.followwise.app.AppService;
import com.followwise.audit.AuditEventStore;
import com.followwise.document.DocumentService;
import com.followwise.document.DocumentStorage;
import com.followwise.identity.User;
import com.followwise.identity.UserRepository;
import com.followwise.ledger.LedgerService;
import com.followwise.party.PartyResponse;
import com.followwise.party.PartyService;
import com.followwise.security.TokenService;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.dao.DataAccessException;
import org.springframework.http.HttpHeaders;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.json.JsonMapper;

import javax.sql.DataSource;
import java.nio.charset.StandardCharsets;
import java.time.Instant;
import java.time.LocalDate;
import java.util.UUID;

import static org.hamcrest.Matchers.containsString;
import static org.junit.jupiter.api.Assertions.*;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.header;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@AutoConfigureMockMvc
class WorkspaceExportAndDeleteTest extends AbstractIntegrationTest {

    @Autowired private MockMvc mockMvc;
    @Autowired private UserRepository userRepository;
    @Autowired private WorkspaceRepository workspaceRepository;
    @Autowired private MembershipRepository membershipRepository;
    @Autowired private TokenService tokenService;
    @Autowired private AppService appService;
    @Autowired private PartyService partyService;
    @Autowired private LedgerService ledgerService;
    @Autowired private DocumentService documentService;
    @Autowired private DocumentStorage documentStorage;
    @Autowired private AuditEventStore auditEventStore;
    @Autowired private JdbcClient jdbcClient;
    @Autowired private DataSource dataSource;

    private final JsonMapper jsonMapper = JsonMapper.builder().build();

    private UUID ws1Id;
    private UUID ws2Id;
    private UUID ownerId;
    private UUID app1Id;
    private UUID party1Id;
    private String ownerToken;
    private String staffToken;
    private String nonMemberToken;
    private String uploadedStorageKey;

    @BeforeEach
    void setUp() throws Exception {
        TestDbHelper.cleanDatabase(dataSource);

        Instant now = Instant.now();
        ownerId = UUID.randomUUID();
        UUID staffId = UUID.randomUUID();
        UUID nonMemberId = UUID.randomUUID();

        User owner = new User(ownerId, "ws-owner@example.com", "hash", now);
        owner.setEmailVerifiedAt(now);
        userRepository.save(owner);

        User staff = new User(staffId, "ws-staff@example.com", "hash", now);
        staff.setEmailVerifiedAt(now);
        userRepository.save(staff);

        User nonMember = new User(nonMemberId, "ws-other@example.com", "hash", now);
        nonMember.setEmailVerifiedAt(now);
        userRepository.save(nonMember);

        Workspace ws1 = new Workspace(UUID.randomUUID(), "Primary Workspace", now);
        Workspace ws2 = new Workspace(UUID.randomUUID(), "Other Workspace", now);
        workspaceRepository.save(ws1);
        workspaceRepository.save(ws2);
        ws1Id = ws1.getId();
        ws2Id = ws2.getId();

        membershipRepository.save(new Membership(UUID.randomUUID(), ownerId, ws1Id, Role.OWNER, now));
        membershipRepository.save(new Membership(UUID.randomUUID(), staffId, ws1Id, Role.STAFF, now));
        membershipRepository.save(new Membership(UUID.randomUUID(), nonMemberId, ws2Id, Role.OWNER, now));

        ownerToken = tokenService.issueAccessToken(ownerId, now);
        staffToken = tokenService.issueAccessToken(staffId, now);
        nonMemberToken = tokenService.issueAccessToken(nonMemberId, now);

        AppResponse app1 = appService.createApp(ws1Id, ownerId,
                new AppPayloadParser.ParsedCreateAppRequest("client-document-tracker", "Client Docs", "UTC"));
        app1Id = app1.id();

        PartyResponse client = partyService.createParty(ws1Id, app1Id, ownerId, "client",
                jsonMapper.readTree("""
                        {
                          "name": "Jane Client",
                          "email": "jane@example.com"
                        }
                        """));
        party1Id = client.id();

        var charge = ledgerService.createCharge(ws1Id, app1Id, party1Id, ownerId,
                "Retainer", 50000L, LocalDate.of(2026, 12, 1), null, UUID.randomUUID(), "/charges");
        var payment = ledgerService.recordPayment(ws1Id, app1Id, charge.id(), ownerId,
                50000L, LocalDate.of(2026, 12, 2), "Paid", UUID.randomUUID(), "/payments");
        ledgerService.reverseEntry(ws1Id, app1Id, payment.id(), ownerId,
                "Duplicate", UUID.randomUUID(), "/reversals");

        documentService.assignChecklist(ws1Id, app1Id, party1Id, ownerId, "onboarding_docs");
        UUID reqId = documentService.listPartyRequests(ws1Id, app1Id, party1Id, ownerId).get(0).id();
        byte[] pdfBytes = "%PDF-1.4\n1 0 obj\n<<>>\nendobj\ntrailer\n<<>>\n%%EOF".getBytes(StandardCharsets.UTF_8);
        var uploaded = documentService.uploadDocument(ws1Id, app1Id, reqId, ownerId, pdfBytes, "id-card.pdf");
        uploadedStorageKey = jdbcClient.sql("SELECT storage_key FROM documents WHERE id = :id")
                .param("id", uploaded.document().id())
                .query(String.class)
                .single();
        assertNotNull(uploadedStorageKey);

        auditEventStore.record(ws1Id, app1Id, ownerId, AuditEventStore.REMINDERS_ENABLED, app1Id);

        // Other workspace data that must remain isolated and untouched
        AppResponse app2 = appService.createApp(ws2Id, nonMemberId,
                new AppPayloadParser.ParsedCreateAppRequest("client-document-tracker", "Other Docs", "UTC"));
        partyService.createParty(ws2Id, app2.id(), nonMemberId, "client",
                jsonMapper.readTree("""
                        {
                          "name": "Other Client",
                          "email": "other@example.com"
                        }
                        """));
    }

    @Test
    void ownerExportsWorkspaceWithoutStorageKeysOrOtherWorkspaces() throws Exception {
        MvcResult result = mockMvc.perform(get("/api/workspaces/" + ws1Id + "/export")
                        .header("Authorization", "Bearer " + ownerToken))
                .andExpect(status().isOk())
                .andExpect(header().string(HttpHeaders.CACHE_CONTROL, containsString("no-store")))
                .andExpect(header().string(HttpHeaders.CONTENT_DISPOSITION, containsString("workspace-export.json")))
                .andReturn();

        String body = result.getResponse().getContentAsString();
        assertFalse(body.contains("storageKey"));
        assertFalse(body.contains("storage_key"));
        assertFalse(body.contains(uploadedStorageKey));
        assertFalse(body.contains("Other Workspace"));
        assertFalse(body.contains("Other Client"));

        JsonNode json = jsonMapper.readTree(body);
        assertEquals(ws1Id.toString(), json.get("workspace").get("id").asText());
        assertEquals("Primary Workspace", json.get("workspace").get("name").asText());
        assertEquals(1, json.get("apps").size());
        assertEquals(1, json.get("parties").size());
        assertEquals(3, json.get("ledgerEntries").size());
        assertFalse(json.get("documentRequests").isEmpty());
        assertEquals(1, json.get("documents").size());
        assertEquals("id-card.pdf", json.get("documents").get(0).get("originalFilename").asText());

        // STAFF -> 403, non-member -> 404
        mockMvc.perform(get("/api/workspaces/" + ws1Id + "/export")
                        .header("Authorization", "Bearer " + staffToken))
                .andExpect(status().isForbidden());

        mockMvc.perform(get("/api/workspaces/" + ws1Id + "/export")
                        .header("Authorization", "Bearer " + nonMemberToken))
                .andExpect(status().isNotFound());
    }

    @Test
    void ownerDeletesWorkspaceRemovesAllRowsAndStorageObjects() throws Exception {
        // STAFF -> 403, non-member -> 404
        mockMvc.perform(delete("/api/workspaces/" + ws1Id)
                        .header("Authorization", "Bearer " + staffToken))
                .andExpect(status().isForbidden());

        mockMvc.perform(delete("/api/workspaces/" + ws1Id)
                        .header("Authorization", "Bearer " + nonMemberToken))
                .andExpect(status().isNotFound());

        // Storage object exists before delete
        try (var stream = documentStorage.open(uploadedStorageKey)) {
            assertTrue(stream.readAllBytes().length > 0);
        }

        mockMvc.perform(delete("/api/workspaces/" + ws1Id)
                        .header("Authorization", "Bearer " + ownerToken))
                .andExpect(status().isNoContent());

        assertEquals(0L, countByCol("workspaces", "id", ws1Id));
        assertEquals(0L, countByCol("memberships", "workspace_id", ws1Id));
        assertEquals(0L, countByCol("apps", "workspace_id", ws1Id));
        assertEquals(0L, countByCol("parties", "workspace_id", ws1Id));
        assertEquals(0L, countByCol("records", "workspace_id", ws1Id));
        assertEquals(0L, countByCol("ledger_entries", "workspace_id", ws1Id));
        assertEquals(0L, countByCol("document_requests", "workspace_id", ws1Id));
        assertEquals(0L, countByCol("documents", "workspace_id", ws1Id));
        assertEquals(0L, countByCol("reminder_events", "workspace_id", ws1Id));
        assertEquals(0L, countByCol("audit_events", "workspace_id", ws1Id));
        assertEquals(0L, countByCol("app_definition_versions", "app_id", app1Id));

        // Storage object removed after commit
        assertThrows(Exception.class, () -> documentStorage.open(uploadedStorageKey));

        // Other workspace untouched
        assertEquals(1L, countByCol("workspaces", "id", ws2Id));
        assertEquals(1L, countByCol("apps", "workspace_id", ws2Id));
    }

    @Test
    void normalImmutabilityStillBlocksDirectDelete() {
        DataAccessException ledgerEx = assertThrows(DataAccessException.class, () ->
                jdbcClient.sql("DELETE FROM ledger_entries WHERE workspace_id = :wid")
                        .param("wid", ws1Id)
                        .update());
        assertTrue(ledgerEx.getMessage().contains("immutable"));

        DataAccessException docEx = assertThrows(DataAccessException.class, () ->
                jdbcClient.sql("DELETE FROM documents WHERE workspace_id = :wid")
                        .param("wid", ws1Id)
                        .update());
        assertTrue(docEx.getMessage().contains("cannot be deleted"));

        DataAccessException auditEx = assertThrows(DataAccessException.class, () ->
                jdbcClient.sql("DELETE FROM audit_events WHERE workspace_id = :wid")
                        .param("wid", ws1Id)
                        .update());
        assertTrue(auditEx.getMessage().contains("immutable"));
    }

    private long countByCol(String table, String col, UUID id) {
        return jdbcClient.sql("SELECT count(*) FROM " + table + " WHERE " + col + " = :id")
                .param("id", id)
                .query(Long.class)
                .single();
    }
}
