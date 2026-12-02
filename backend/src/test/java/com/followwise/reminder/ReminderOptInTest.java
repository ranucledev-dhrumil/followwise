package com.followwise.reminder;

import com.followwise.AbstractIntegrationTest;
import com.followwise.TestDbHelper;
import com.followwise.app.AppPayloadParser;
import com.followwise.app.AppResponse;
import com.followwise.app.AppService;
import com.followwise.identity.User;
import com.followwise.identity.UserRepository;
import com.followwise.ledger.LedgerService;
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

import javax.sql.DataSource;
import java.time.Instant;
import java.time.LocalDate;
import java.util.UUID;

import static org.junit.jupiter.api.Assertions.*;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

@AutoConfigureMockMvc
class ReminderOptInTest extends AbstractIntegrationTest {

    @Autowired private MockMvc mockMvc;
    @Autowired private UserRepository userRepository;
    @Autowired private WorkspaceRepository workspaceRepository;
    @Autowired private MembershipRepository membershipRepository;
    @Autowired private TokenService tokenService;
    @Autowired private AppService appService;
    @Autowired private PartyService partyService;
    @Autowired private LedgerService ledgerService;
    @Autowired private ReminderEngineService reminderEngineService;
    @Autowired private ReminderProperties reminderProperties;
    @Autowired private DataSource dataSource;

    private final JsonMapper jsonMapper = JsonMapper.builder().build();

    private UUID workspace1Id;
    private UUID workspace2Id;
    private UUID appId;
    private UUID ownerId;
    private String ownerToken;
    private String staffToken;
    private String nonMemberToken;

    @BeforeEach
    void setUp() throws Exception {
        TestDbHelper.cleanDatabase(dataSource);
        reminderProperties.setRemindersEnabled(true);
        reminderProperties.setSendHour(0);

        Instant now = Instant.now();
        ownerId = UUID.randomUUID();
        UUID staffId = UUID.randomUUID();
        UUID nonMemberId = UUID.randomUUID();

        User owner = new User(ownerId, "owner-optin@example.com", "hash", now);
        owner.setEmailVerifiedAt(now);
        userRepository.save(owner);

        User staff = new User(staffId, "staff-optin@example.com", "hash", now);
        staff.setEmailVerifiedAt(now);
        userRepository.save(staff);

        User nonMember = new User(nonMemberId, "nonmember-optin@example.com", "hash", now);
        nonMember.setEmailVerifiedAt(now);
        userRepository.save(nonMember);

        Workspace ws1 = new Workspace(UUID.randomUUID(), "OptIn Co", now);
        Workspace ws2 = new Workspace(UUID.randomUUID(), "Other Co", now);
        workspaceRepository.save(ws1);
        workspaceRepository.save(ws2);
        workspace1Id = ws1.getId();
        workspace2Id = ws2.getId();

        membershipRepository.save(new Membership(UUID.randomUUID(), ownerId, workspace1Id, Role.OWNER, now));
        membershipRepository.save(new Membership(UUID.randomUUID(), staffId, workspace1Id, Role.STAFF, now));
        membershipRepository.save(new Membership(UUID.randomUUID(), nonMemberId, workspace2Id, Role.OWNER, now));

        ownerToken = tokenService.issueAccessToken(ownerId, now);
        staffToken = tokenService.issueAccessToken(staffId, now);
        nonMemberToken = tokenService.issueAccessToken(nonMemberId, now);

        AppResponse app = appService.createApp(workspace1Id, ownerId,
                new AppPayloadParser.ParsedCreateAppRequest("rental-property-manager", "OptIn Rentals", "UTC"));
        appId = app.id();
    }

    @Test
    void newAppDefaultsRemindersEnabledFalseAndSkipsNonDryRun() throws Exception {
        AppResponse fetched = appService.getApp(workspace1Id, appId, ownerId);
        assertFalse(fetched.remindersEnabled());

        PartyResponse tenant = partyService.createParty(workspace1Id, appId, ownerId, "tenant",
                jsonMapper.readTree("""
                        {
                          "name": "Bob Tenant",
                          "email": "bob@example.com",
                          "monthly_rent": 100000,
                          "due_day": 1,
                          "lease_start": "2026-01-01",
                          "lease_end": "2026-12-31"
                        }
                        """));
        ledgerService.createCharge(workspace1Id, appId, tenant.id(), ownerId,
                "Rent", 100000L, LocalDate.now().plusDays(1), null, null, null);

        var skippedRes = reminderEngineService.processApp(workspace1Id, appId, false, false);
        assertFalse(skippedRes.remindersEnabled());
        assertEquals(0, skippedRes.queued());

        mockMvc.perform(post("/api/workspaces/" + workspace1Id + "/apps/" + appId + "/reminders/enable")
                        .header("Authorization", "Bearer " + ownerToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.remindersEnabled").value(true));

        AppResponse afterEnable = appService.getApp(workspace1Id, appId, ownerId);
        assertTrue(afterEnable.remindersEnabled());

        mockMvc.perform(post("/api/workspaces/" + workspace1Id + "/apps/" + appId + "/reminders/disable")
                        .header("Authorization", "Bearer " + ownerToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.remindersEnabled").value(false));

        AppResponse afterDisable = appService.getApp(workspace1Id, appId, ownerId);
        assertFalse(afterDisable.remindersEnabled());
    }

    @Test
    void optInPermissionsAndArchivedApp() throws Exception {
        mockMvc.perform(post("/api/workspaces/" + workspace1Id + "/apps/" + appId + "/reminders/enable")
                        .header("Authorization", "Bearer " + staffToken))
                .andExpect(status().isForbidden());

        mockMvc.perform(post("/api/workspaces/" + workspace1Id + "/apps/" + appId + "/reminders/enable")
                        .header("Authorization", "Bearer " + nonMemberToken))
                .andExpect(status().isNotFound());

        appService.archiveApp(workspace1Id, appId, ownerId);

        mockMvc.perform(post("/api/workspaces/" + workspace1Id + "/apps/" + appId + "/reminders/enable")
                        .header("Authorization", "Bearer " + ownerToken))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.type").value("app_archived"));
    }
}
