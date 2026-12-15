package com.followwise.workspace;

import com.followwise.AbstractIntegrationTest;
import com.followwise.TestDbHelper;
import com.followwise.app.AppPayloadParser;
import com.followwise.app.AppService;
import com.followwise.identity.User;
import com.followwise.identity.UserRepository;
import com.followwise.security.TokenService;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.test.web.servlet.MockMvc;

import javax.sql.DataSource;
import java.time.Instant;
import java.util.UUID;

import static org.junit.jupiter.api.Assertions.*;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@AutoConfigureMockMvc
class WorkspaceExportTest extends AbstractIntegrationTest {

    @Autowired private MockMvc mockMvc;
    @Autowired private UserRepository userRepository;
    @Autowired private WorkspaceRepository workspaceRepository;
    @Autowired private MembershipRepository membershipRepository;
    @Autowired private TokenService tokenService;
    @Autowired private AppService appService;
    @Autowired private DataSource dataSource;

    private UUID ws1Id;
    private String owner1Token;

    @BeforeEach
    void setUp() {
        TestDbHelper.cleanDatabase(dataSource);
        Instant now = Instant.now();
        UUID u1 = UUID.randomUUID();
        UUID u2 = UUID.randomUUID();

        User user1 = new User(u1, "exp1@example.com", "hash", now);
        user1.setEmailVerifiedAt(now);
        userRepository.save(user1);

        User user2 = new User(u2, "exp2@example.com", "hash", now);
        user2.setEmailVerifiedAt(now);
        userRepository.save(user2);

        Workspace ws1 = new Workspace(UUID.randomUUID(), "Own Export WS", now);
        Workspace ws2 = new Workspace(UUID.randomUUID(), "Foreign Export WS", now);
        workspaceRepository.save(ws1);
        workspaceRepository.save(ws2);
        ws1Id = ws1.getId();

        membershipRepository.save(new Membership(UUID.randomUUID(), u1, ws1Id, Role.OWNER, now));
        membershipRepository.save(new Membership(UUID.randomUUID(), u2, ws2.getId(), Role.OWNER, now));
        owner1Token = tokenService.issueAccessToken(u1, now);

        appService.createApp(ws1Id, u1, new AppPayloadParser.ParsedCreateAppRequest("rental-property-manager", "Own App", "UTC"));
        appService.createApp(ws2.getId(), u2, new AppPayloadParser.ParsedCreateAppRequest("rental-property-manager", "Foreign App", "UTC"));
    }

    @Test
    void exportContainsOnlyOwnWorkspaceData() throws Exception {
        String body = mockMvc.perform(get("/api/workspaces/" + ws1Id + "/export")
                        .header("Authorization", "Bearer " + owner1Token))
                .andExpect(status().isOk())
                .andReturn().getResponse().getContentAsString();

        assertTrue(body.contains("Own Export WS"));
        assertTrue(body.contains("Own App"));
        assertFalse(body.contains("Foreign Export WS"));
        assertFalse(body.contains("Foreign App"));
    }
}
