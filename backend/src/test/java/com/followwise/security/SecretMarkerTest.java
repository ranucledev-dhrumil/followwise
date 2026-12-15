package com.followwise.security;

import com.followwise.AbstractIntegrationTest;
import com.followwise.TestDbHelper;
import com.followwise.app.AppPayloadParser;
import com.followwise.app.AppResponse;
import com.followwise.app.AppService;
import com.followwise.identity.User;
import com.followwise.identity.UserRepository;
import com.followwise.party.PartyResponse;
import com.followwise.party.PartyService;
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
import tools.jackson.databind.json.JsonMapper;

import javax.sql.DataSource;
import java.time.Instant;
import java.util.UUID;

import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@AutoConfigureMockMvc
class SecretMarkerTest extends AbstractIntegrationTest {

    @Autowired private MockMvc mockMvc;
    @Autowired private UserRepository userRepository;
    @Autowired private WorkspaceRepository workspaceRepository;
    @Autowired private MembershipRepository membershipRepository;
    @Autowired private TokenService tokenService;
    @Autowired private AppService appService;
    @Autowired private PartyService partyService;
    @Autowired private DataSource dataSource;

    private final JsonMapper jsonMapper = JsonMapper.builder().build();

    @BeforeEach
    void setUp() {
        TestDbHelper.cleanDatabase(dataSource);
    }

    @Test
    void queryParametersAndPathVariablesNeverEchoed() throws Exception {
        Instant now = Instant.now();
        UUID ownerId = UUID.randomUUID();
        User owner = new User(ownerId, "marker-owner@example.com", "hash", now);
        owner.setEmailVerifiedAt(now);
        userRepository.save(owner);

        Workspace ws = new Workspace(UUID.randomUUID(), "Marker WS", now);
        workspaceRepository.save(ws);
        membershipRepository.save(new Membership(UUID.randomUUID(), ownerId, ws.getId(), Role.OWNER, now));
        String token = tokenService.issueAccessToken(ownerId, now);

        AppResponse app = appService.createApp(ws.getId(), ownerId,
                new AppPayloadParser.ParsedCreateAppRequest("client-document-tracker", "Marker Docs", "UTC"));
        PartyResponse party = partyService.createParty(ws.getId(), app.id(), ownerId, "client",
                jsonMapper.readTree("{\"name\":\"Marker Client\",\"email\":\"mc@example.com\"}"));

        String marker = "SECRET_MARKER_GATE_999";

        String assignBody = mockMvc.perform(post("/api/workspaces/" + ws.getId() + "/apps/" + app.id()
                        + "/parties/" + party.id() + "/document-requests")
                        .header("Authorization", "Bearer " + token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"checklistId\":\"" + marker + "\"}"))
                .andExpect(status().isUnprocessableEntity())
                .andReturn().getResponse().getContentAsString();
        assertFalse(assignBody.contains(marker), "Body parameter marker echoed: " + assignBody);

        String listBody = mockMvc.perform(get("/api/workspaces/" + ws.getId() + "/apps/" + app.id()
                        + "/document-requests?status=" + marker)
                        .header("Authorization", "Bearer " + token))
                .andExpect(status().isBadRequest())
                .andReturn().getResponse().getContentAsString();
        assertFalse(listBody.contains(marker), "Query parameter marker echoed: " + listBody);

        String pathBody = mockMvc.perform(get("/api/workspaces/" + ws.getId() + "/apps/" + app.id()
                        + "/parties/" + marker)
                        .header("Authorization", "Bearer " + token))
                .andExpect(status().isBadRequest())
                .andReturn().getResponse().getContentAsString();
        assertFalse(pathBody.contains(marker), "Path variable marker echoed: " + pathBody);
    }
}
