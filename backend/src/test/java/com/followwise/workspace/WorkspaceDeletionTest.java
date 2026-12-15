package com.followwise.workspace;

import com.followwise.AbstractIntegrationTest;
import com.followwise.TestDbHelper;
import com.followwise.app.AppPayloadParser;
import com.followwise.app.AppResponse;
import com.followwise.app.AppService;
import com.followwise.document.DocumentService;
import com.followwise.document.DocumentStorage;
import com.followwise.identity.User;
import com.followwise.identity.UserRepository;
import com.followwise.party.PartyResponse;
import com.followwise.party.PartyService;
import com.followwise.security.TokenService;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.test.web.servlet.MockMvc;
import tools.jackson.databind.json.JsonMapper;

import javax.sql.DataSource;
import java.nio.charset.StandardCharsets;
import java.time.Instant;
import java.util.UUID;

import static org.junit.jupiter.api.Assertions.*;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@AutoConfigureMockMvc
class WorkspaceDeletionTest extends AbstractIntegrationTest {

    @Autowired private MockMvc mockMvc;
    @Autowired private UserRepository userRepository;
    @Autowired private WorkspaceRepository workspaceRepository;
    @Autowired private MembershipRepository membershipRepository;
    @Autowired private TokenService tokenService;
    @Autowired private AppService appService;
    @Autowired private PartyService partyService;
    @Autowired private DocumentService documentService;
    @Autowired private DocumentStorage documentStorage;
    @Autowired private JdbcClient jdbcClient;
    @Autowired private DataSource dataSource;

    private final JsonMapper jsonMapper = JsonMapper.builder().build();

    private UUID wsId;
    private String ownerToken;
    private String storageKey;

    @BeforeEach
    void setUp() throws Exception {
        TestDbHelper.cleanDatabase(dataSource);
        Instant now = Instant.now();
        UUID ownerId = UUID.randomUUID();
        User owner = new User(ownerId, "del-gate@example.com", "hash", now);
        owner.setEmailVerifiedAt(now);
        userRepository.save(owner);

        Workspace ws = new Workspace(UUID.randomUUID(), "Delete Gate WS", now);
        workspaceRepository.save(ws);
        wsId = ws.getId();
        membershipRepository.save(new Membership(UUID.randomUUID(), ownerId, wsId, Role.OWNER, now));
        ownerToken = tokenService.issueAccessToken(ownerId, now);

        AppResponse app = appService.createApp(wsId, ownerId,
                new AppPayloadParser.ParsedCreateAppRequest("client-document-tracker", "Del Docs", "UTC"));
        PartyResponse party = partyService.createParty(wsId, app.id(), ownerId, "client",
                jsonMapper.readTree("{\"name\":\"Del Client\",\"email\":\"dc@example.com\"}"));
        documentService.assignChecklist(wsId, app.id(), party.id(), ownerId, "onboarding_docs");
        UUID reqId = documentService.listPartyRequests(wsId, app.id(), party.id(), ownerId).get(0).id();
        var uploaded = documentService.uploadDocument(wsId, app.id(), reqId, ownerId,
                "%PDF-1.4\n%%EOF".getBytes(StandardCharsets.UTF_8), "doc.pdf");
        storageKey = jdbcClient.sql("SELECT storage_key FROM documents WHERE id = :id")
                .param("id", uploaded.document().id())
                .query(String.class)
                .single();
    }

    @Test
    void deletionRemovesEveryRowAndStorageObject() throws Exception {
        mockMvc.perform(delete("/api/workspaces/" + wsId)
                        .header("Authorization", "Bearer " + ownerToken))
                .andExpect(status().isNoContent());

        assertEquals(0L, jdbcClient.sql("SELECT count(*) FROM workspaces WHERE id = :id").param("id", wsId).query(Long.class).single());
        assertEquals(0L, jdbcClient.sql("SELECT count(*) FROM documents WHERE workspace_id = :id").param("id", wsId).query(Long.class).single());
        assertEquals(0L, jdbcClient.sql("SELECT count(*) FROM apps WHERE workspace_id = :id").param("id", wsId).query(Long.class).single());
        assertThrows(Exception.class, () -> documentStorage.open(storageKey));
    }
}
