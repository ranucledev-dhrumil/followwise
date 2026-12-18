package com.followwise.ai;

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
import org.springframework.test.context.bean.override.mockito.MockitoSpyBean;
import org.springframework.test.web.servlet.MockMvc;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.json.JsonMapper;

import javax.sql.DataSource;
import java.time.Instant;
import java.util.List;
import java.util.UUID;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@AutoConfigureMockMvc
class AiInterviewApiTest extends AbstractIntegrationTest {

    @Autowired private MockMvc mockMvc;
    @Autowired private UserRepository userRepository;
    @Autowired private WorkspaceRepository workspaceRepository;
    @Autowired private MembershipRepository membershipRepository;
    @Autowired private TokenService tokenService;
    @Autowired private AiRateLimiter aiRateLimiter;
    @Autowired private AiProperties aiProperties;
    @Autowired private DataSource dataSource;

    @MockitoSpyBean
    private StubAiInterviewProvider stubAiInterviewProvider;

    private final JsonMapper jsonMapper = JsonMapper.builder().build();

    private UUID wsId;
    private String ownerToken;
    private String staffToken;

    @BeforeEach
    void setUp() {
        TestDbHelper.cleanDatabase(dataSource);
        aiRateLimiter.clear();
        reset(stubAiInterviewProvider);

        Instant now = Instant.now();

        User owner = new User(UUID.randomUUID(), "ai-owner@example.com", "hash", now);
        owner.setEmailVerifiedAt(now);
        userRepository.save(owner);

        User staff = new User(UUID.randomUUID(), "ai-staff@example.com", "hash", now);
        staff.setEmailVerifiedAt(now);
        userRepository.save(staff);

        Workspace ws = new Workspace(UUID.randomUUID(), "AI WS", now);
        workspaceRepository.save(ws);
        wsId = ws.getId();

        membershipRepository.save(new Membership(UUID.randomUUID(), owner.getId(), wsId, Role.OWNER, now));
        membershipRepository.save(new Membership(UUID.randomUUID(), staff.getId(), wsId, Role.STAFF, now));

        ownerToken = tokenService.issueAccessToken(owner.getId(), now);
        staffToken = tokenService.issueAccessToken(staff.getId(), now);
    }

    @Test
    void ownerCanPreviewAiInterviewAndCreateCustomApp() throws Exception {
        String previewRes = mockMvc.perform(post("/api/workspaces/" + wsId + "/ai/interview")
                        .header("Authorization", "Bearer " + ownerToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"businessDescription\":\"I run a piano tutoring studio\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.usedFallback").value(false))
                .andExpect(jsonPath("$.provider").value("stub"))
                .andExpect(jsonPath("$.followUpQuestions").isArray())
                .andExpect(jsonPath("$.definition.partyTypes[0].id").value("student"))
                .andReturn().getResponse().getContentAsString();

        JsonNode previewNode = jsonMapper.readTree(previewRes);
        JsonNode definition = previewNode.get("definition");

        String createBody = jsonMapper.writeValueAsString(
                jsonMapper.createObjectNode()
                        .put("name", "Harmony Piano Studio")
                        .put("timezone", "America/New_York")
                        .set("definition", definition)
        );

        String createdRes = mockMvc.perform(post("/api/workspaces/" + wsId + "/apps/custom")
                        .header("Authorization", "Bearer " + ownerToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(createBody))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.name").value("Harmony Piano Studio"))
                .andExpect(jsonPath("$.currentVersion").value(1))
                .andExpect(jsonPath("$.definition.partyTypes[0].id").value("student"))
                .andReturn().getResponse().getContentAsString();

        String appId = jsonMapper.readTree(createdRes).get("id").asText();

        mockMvc.perform(get("/api/workspaces/" + wsId + "/apps/" + appId + "/forms")
                        .header("Authorization", "Bearer " + ownerToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.appName").value("Harmony Piano Studio"));
    }

    @Test
    void staffCannotRunAiInterview() throws Exception {
        mockMvc.perform(post("/api/workspaces/" + wsId + "/ai/interview")
                        .header("Authorization", "Bearer " + staffToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"businessDescription\":\"I run a tutoring studio\"}"))
                .andExpect(status().isForbidden());

        mockMvc.perform(post("/api/workspaces/" + wsId + "/apps/custom")
                        .header("Authorization", "Bearer " + staffToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"name\":\"Test\",\"definition\":{}}"))
                .andExpect(status().isForbidden());
    }

    @Test
    void invalidProviderOutputFallsBackToValidatedTemplate() throws Exception {
        doReturn(new AiRawResult(List.of("Follow-up?"), "{\"invalid\":true}"))
                .when(stubAiInterviewProvider)
                .generate(any());

        mockMvc.perform(post("/api/workspaces/" + wsId + "/ai/interview")
                        .header("Authorization", "Bearer " + ownerToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"businessDescription\":\"I collect tax documents from clients\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.usedFallback").value(true))
                .andExpect(jsonPath("$.followUpQuestions.length()").value(0))
                .andExpect(jsonPath("$.definition.partyTypes[0].id").value("client"));

        verify(stubAiInterviewProvider, times(2)).generate(any());
    }

    @Test
    void aiInterviewEnforcesPerUserHourlyRateLimit() throws Exception {
        int limit = aiProperties.getMaxRequestsPerHour();
        for (int i = 0; i < limit; i++) {
            mockMvc.perform(post("/api/workspaces/" + wsId + "/ai/interview")
                            .header("Authorization", "Bearer " + ownerToken)
                            .contentType(MediaType.APPLICATION_JSON)
                            .content("{\"businessDescription\":\"Rental properties\"}"))
                    .andExpect(status().isOk());
        }

        mockMvc.perform(post("/api/workspaces/" + wsId + "/ai/interview")
                        .header("Authorization", "Bearer " + ownerToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"businessDescription\":\"Rental properties\"}"))
                .andExpect(status().isTooManyRequests());
    }
}
