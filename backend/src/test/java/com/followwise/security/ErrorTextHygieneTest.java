package com.followwise.security;

import com.followwise.AbstractIntegrationTest;
import com.followwise.TestDbHelper;
import com.followwise.app.AppPayloadParser;
import com.followwise.app.AppResponse;
import com.followwise.app.AppService;
import com.followwise.email.EmailSender;
import com.followwise.identity.User;
import com.followwise.identity.UserRepository;
import com.followwise.outbox.EmailOutbox;
import com.followwise.outbox.OutboxRepository;
import com.followwise.outbox.OutboxService;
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
import org.springframework.test.util.ReflectionTestUtils;
import org.springframework.test.web.servlet.MockMvc;
import tools.jackson.databind.json.JsonMapper;

import javax.sql.DataSource;
import java.nio.file.Files;
import java.nio.file.Path;
import java.time.Instant;
import java.util.List;
import java.util.UUID;
import java.util.regex.Pattern;
import java.util.stream.Stream;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.Mockito.doThrow;
import static org.mockito.Mockito.mock;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@AutoConfigureMockMvc
class ErrorTextHygieneTest extends AbstractIntegrationTest {

    @Autowired private MockMvc mockMvc;
    @Autowired private UserRepository userRepository;
    @Autowired private WorkspaceRepository workspaceRepository;
    @Autowired private MembershipRepository membershipRepository;
    @Autowired private TokenService tokenService;
    @Autowired private AppService appService;
    @Autowired private PartyService partyService;
    @Autowired private OutboxRepository outboxRepository;
    @Autowired private DataSource dataSource;

    private final JsonMapper jsonMapper = JsonMapper.builder().build();

    @BeforeEach
    void setUp() throws Exception {
        TestDbHelper.cleanDatabase(dataSource);
    }

    @Test
    void secretMarkerNotEchoedInDocumentErrors() throws Exception {
        Instant now = Instant.now();
        UUID ownerId = UUID.randomUUID();
        User owner = new User(ownerId, "hygiene-owner@example.com", "hash", now);
        owner.setEmailVerifiedAt(now);
        userRepository.save(owner);

        Workspace ws = new Workspace(UUID.randomUUID(), "Hygiene Co", now);
        workspaceRepository.save(ws);
        membershipRepository.save(new Membership(UUID.randomUUID(), ownerId, ws.getId(), Role.OWNER, now));
        String token = tokenService.issueAccessToken(ownerId, now);

        AppResponse app = appService.createApp(ws.getId(), ownerId,
                new AppPayloadParser.ParsedCreateAppRequest("client-document-tracker", "Hygiene Docs", "UTC"));
        PartyResponse party = partyService.createParty(ws.getId(), app.id(), ownerId, "client",
                jsonMapper.readTree("{\"name\":\"Client One\",\"email\":\"c1@example.com\"}"));

        String secretMarker = "SECRET_MARKER_XYZ_987";

        // 1. checklistId secret marker must not be echoed in 422 response
        String assignBody = mockMvc.perform(post("/api/workspaces/" + ws.getId() + "/apps/" + app.id()
                        + "/parties/" + party.id() + "/document-requests")
                        .header("Authorization", "Bearer " + token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"checklistId\":\"" + secretMarker + "\"}"))
                .andExpect(status().isUnprocessableEntity())
                .andReturn().getResponse().getContentAsString();
        assertFalse(assignBody.contains(secretMarker), "checklistId secret marker echoed: " + assignBody);

        // 2. status query filter secret marker must not be echoed in 400 response
        String listBody = mockMvc.perform(get("/api/workspaces/" + ws.getId() + "/apps/" + app.id()
                        + "/document-requests?status=" + secretMarker)
                        .header("Authorization", "Bearer " + token))
                .andExpect(status().isBadRequest())
                .andReturn().getResponse().getContentAsString();
        assertFalse(listBody.contains(secretMarker), "status filter secret marker echoed: " + listBody);
    }

    @Test
    void outboxLastErrorExcludesRecipientEmail() {
        EmailSender failingSender = mock(EmailSender.class);
        doThrow(new RuntimeException("550 5.1.1 User unknown: victim-secret@example.com"))
                .when(failingSender).send(anyString(), anyString(), anyString());

        OutboxService isolatedOutboxService = new OutboxService(outboxRepository, failingSender);
        ReflectionTestUtils.setField(isolatedOutboxService, "mailDailyCap", 400);
        EmailOutbox item = new EmailOutbox(
                UUID.randomUUID(),
                EmailOutbox.KIND_VERIFY_EMAIL,
                "victim-secret@example.com",
                "Test subject",
                "Test body",
                Instant.now().minusSeconds(10)
        );
        outboxRepository.save(item);

        int processed = isolatedOutboxService.processOutboxBatch();
        assertEquals(1, processed);

        EmailOutbox updated = outboxRepository.findById(item.getId()).orElseThrow();
        assertEquals("RuntimeException", updated.getLastError());
        assertFalse(updated.getLastError().contains("victim-secret@example.com"));
    }

    @Test
    void noThrownExceptionConcatenatesParameters() throws Exception {
        Path mainJavaRoot = Path.of("src", "main", "java");
        Pattern badThrow = Pattern.compile(
                "throw\\s+new\\s+\\w*(BadRequest|Forbidden|NotFound|Unauthorized)\\w*Exception\\s*\\([^;]*(\\+|String\\.format)");

        List<String> violations;
        try (Stream<Path> walk = Files.walk(mainJavaRoot)) {
            violations = walk
                    .filter(p -> p.toString().endsWith(".java"))
                    .flatMap(p -> {
                        try {
                            String content = Files.readString(p);
                            var m = badThrow.matcher(content);
                            if (m.find() && !m.group(0).contains("StorageFileNotFoundException")) {
                                return Stream.of(p + ": " + m.group(0));
                            }
                        } catch (Exception ignored) {
                        }
                        return Stream.empty();
                    })
                    .toList();
        }
        assertTrue(violations.isEmpty(), "Client-facing exceptions must use fixed text: " + violations);
    }
}
