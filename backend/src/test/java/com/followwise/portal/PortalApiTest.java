package com.followwise.portal;

import com.followwise.AbstractIntegrationTest;
import com.followwise.TestDbHelper;
import com.followwise.app.AppPayloadParser;
import com.followwise.app.AppResponse;
import com.followwise.app.AppService;
import com.followwise.document.DocumentService;
import com.followwise.identity.User;
import com.followwise.identity.UserRepository;
import com.followwise.ledger.LedgerService;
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
import org.springframework.test.web.servlet.MockMvc;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.json.JsonMapper;

import javax.sql.DataSource;
import java.nio.charset.StandardCharsets;
import java.time.Instant;
import java.time.LocalDate;
import java.util.UUID;

import static org.junit.jupiter.api.Assertions.*;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.asyncDispatch;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.content;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.request;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@AutoConfigureMockMvc
class PortalApiTest extends AbstractIntegrationTest {

    @Autowired private MockMvc mockMvc;
    @Autowired private UserRepository userRepository;
    @Autowired private WorkspaceRepository workspaceRepository;
    @Autowired private MembershipRepository membershipRepository;
    @Autowired private TokenService tokenService;
    @Autowired private AppService appService;
    @Autowired private PartyService partyService;
    @Autowired private LedgerService ledgerService;
    @Autowired private DocumentService documentService;
    @Autowired private OutboxRepository outboxRepository;
    @Autowired private DataSource dataSource;

    private final JsonMapper jsonMapper = JsonMapper.builder().build();

    private UUID wsId;
    private UUID appId;
    private UUID party1Id;
    private UUID party2Id;
    private UUID party1ReqId;
    private UUID party2ReqId;
    private String ownerToken;
    private String portal1Token;
    private String portal2Token;

    @BeforeEach
    void setUp() throws Exception {
        TestDbHelper.cleanDatabase(dataSource);
        Instant now = Instant.now();

        UUID ownerId = UUID.randomUUID();
        User owner = new User(ownerId, "papi-owner@example.com", "hash", now);
        owner.setEmailVerifiedAt(now);
        userRepository.save(owner);

        Workspace ws = new Workspace(UUID.randomUUID(), "Portal API WS", now);
        workspaceRepository.save(ws);
        wsId = ws.getId();
        membershipRepository.save(new Membership(UUID.randomUUID(), ownerId, wsId, Role.OWNER, now));
        ownerToken = tokenService.issueAccessToken(ownerId, now);

        AppResponse app = appService.createApp(wsId, ownerId,
                new AppPayloadParser.ParsedCreateAppRequest("client-document-tracker", "Client Portal Docs", "UTC"));
        appId = app.id();

        PartyResponse p1 = partyService.createParty(wsId, appId, ownerId, "client",
                jsonMapper.readTree("{\"name\":\"Client One\",\"email\":\"client1@example.com\"}"));
        PartyResponse p2 = partyService.createParty(wsId, appId, ownerId, "client",
                jsonMapper.readTree("{\"name\":\"Client Two\",\"email\":\"client2@example.com\"}"));
        party1Id = p1.id();
        party2Id = p2.id();

        ledgerService.createCharge(wsId, appId, party1Id, ownerId,
                "Retainer One", 25000L, LocalDate.of(2026, 12, 1), null, UUID.randomUUID(), "/c1");
        ledgerService.createCharge(wsId, appId, party2Id, ownerId,
                "Retainer Two", 99000L, LocalDate.of(2026, 12, 1), null, UUID.randomUUID(), "/c2");

        documentService.assignChecklist(wsId, appId, party1Id, ownerId, "onboarding_docs");
        documentService.assignChecklist(wsId, appId, party2Id, ownerId, "onboarding_docs");
        party1ReqId = documentService.listPartyRequests(wsId, appId, party1Id, ownerId).get(0).id();
        party2ReqId = documentService.listPartyRequests(wsId, appId, party2Id, ownerId).get(0).id();

        portal1Token = inviteAndAccept(party1Id);
        portal2Token = inviteAndAccept(party2Id);
    }

    @Test
    void portalUserSeesOnlyOwnPartiesChargesAndDocuments() throws Exception {
        mockMvc.perform(get("/api/portal/parties")
                        .header("Authorization", "Bearer " + portal1Token))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.length()").value(1))
                .andExpect(jsonPath("$[0].partyId").value(party1Id.toString()))
                .andExpect(jsonPath("$[0].displayName").value("Client One"));

        String summary = mockMvc.perform(get("/api/portal/parties/" + party1Id + "/summary")
                        .header("Authorization", "Bearer " + portal1Token))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.ledgerSummary.balanceCents").value(25000))
                .andExpect(jsonPath("$.charges[0].label").value("Retainer One"))
                .andReturn().getResponse().getContentAsString();

        assertFalse(summary.contains("Client Two"));
        assertFalse(summary.contains("Retainer Two"));
    }

    @Test
    void portalUserCannotAccessOtherPartysSummaryOrDocuments() throws Exception {
        mockMvc.perform(get("/api/portal/parties/" + party2Id + "/summary")
                        .header("Authorization", "Bearer " + portal1Token))
                .andExpect(status().isNotFound());

        mockMvc.perform(post("/api/portal/parties/" + party2Id + "/documents/" + party2ReqId + "/upload")
                        .header("Authorization", "Bearer " + portal1Token)
                        .header("X-Filename", "evil.pdf")
                        .contentType(MediaType.APPLICATION_PDF)
                        .content("%PDF-1.4\n%%EOF".getBytes(StandardCharsets.UTF_8)))
                .andExpect(status().isNotFound());

        // Cross-party requestId on own partyId also 404
        mockMvc.perform(post("/api/portal/parties/" + party1Id + "/documents/" + party2ReqId + "/upload")
                        .header("Authorization", "Bearer " + portal1Token)
                        .header("X-Filename", "cross.pdf")
                        .contentType(MediaType.APPLICATION_PDF)
                        .content("%PDF-1.4\n%%EOF".getBytes(StandardCharsets.UTF_8)))
                .andExpect(status().isNotFound());

        // Admin workspace routes stay 403 for PORTAL_USER
        mockMvc.perform(get("/api/workspaces/" + wsId + "/apps")
                        .header("Authorization", "Bearer " + portal1Token))
                .andExpect(status().isForbidden());
    }

    @Test
    void portalUserCanUploadAndDownloadOwnDocument() throws Exception {
        byte[] pdfBytes = "%PDF-1.4\n1 0 obj\n<<>>\nendobj\n%%EOF".getBytes(StandardCharsets.UTF_8);

        String uploadJson = mockMvc.perform(post("/api/portal/parties/" + party1Id + "/documents/" + party1ReqId + "/upload")
                        .header("Authorization", "Bearer " + portal1Token)
                        .header("X-Filename", "my-id.pdf")
                        .contentType(MediaType.APPLICATION_PDF)
                        .content(pdfBytes))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.originalFilename").value("my-id.pdf"))
                .andReturn().getResponse().getContentAsString();

        JsonNode uploaded = jsonMapper.readTree(uploadJson);
        String versionId = uploaded.get("id").asText();

        var dlRes = mockMvc.perform(get("/api/portal/parties/" + party1Id + "/documents/" + party1ReqId + "/versions/" + versionId + "/download")
                        .header("Authorization", "Bearer " + portal1Token))
                .andExpect(status().isOk())
                .andExpect(request().asyncStarted())
                .andReturn();

        mockMvc.perform(asyncDispatch(dlRes))
                .andExpect(status().isOk())
                .andExpect(content().bytes(pdfBytes));

        // Party 2 cannot download Party 1's document
        mockMvc.perform(get("/api/portal/parties/" + party1Id + "/documents/" + party1ReqId + "/versions/" + versionId + "/download")
                        .header("Authorization", "Bearer " + portal2Token))
                .andExpect(status().isNotFound());
    }

    @Test
    void revokedPortalUserLosesPortalAccess() throws Exception {
        mockMvc.perform(delete("/api/workspaces/" + wsId + "/apps/" + appId + "/parties/" + party1Id + "/portal-access")
                        .header("Authorization", "Bearer " + ownerToken))
                .andExpect(status().isNoContent());

        mockMvc.perform(get("/api/portal/parties")
                        .header("Authorization", "Bearer " + portal1Token))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.length()").value(0));

        mockMvc.perform(get("/api/portal/parties/" + party1Id + "/summary")
                        .header("Authorization", "Bearer " + portal1Token))
                .andExpect(status().isNotFound());
    }

    private String inviteAndAccept(UUID partyId) throws Exception {
        mockMvc.perform(post("/api/workspaces/" + wsId + "/apps/" + appId + "/parties/" + partyId + "/portal-invite")
                        .header("Authorization", "Bearer " + ownerToken))
                .andExpect(status().isCreated());

        var items = outboxRepository.findAll();
        String body = items.get(items.size() - 1).getBodyText();
        String rawToken = body.substring(body.indexOf("token=") + "token=".length()).trim();

        String resp = mockMvc.perform(post("/api/auth/portal-accept")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"token\":\"" + rawToken + "\",\"password\":\"Str0ngPass!123\",\"termsAccepted\":true}"))
                .andExpect(status().isOk())
                .andReturn().getResponse().getContentAsString();

        return jsonMapper.readTree(resp).get("accessToken").asText();
    }

    @Test
    void portalSummaryIncludesProfileFieldsAndLedgerMode() throws Exception {
        mockMvc.perform(get("/api/portal/parties/" + party1Id + "/summary")
                        .header("Authorization", "Bearer " + portal1Token))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.ledgerMode").value("hidden"))
                .andExpect(jsonPath("$.hasChecklists").value(true))
                .andExpect(jsonPath("$.profileFields").isArray())
                .andExpect(jsonPath("$.profileFields[?(@.id=='name')].value").value("Client One"))
                .andExpect(jsonPath("$.profileFields[?(@.id=='email')].value").value("client1@example.com"));
    }
}
