package com.followwise.reminder;

import com.followwise.AbstractIntegrationTest;
import com.followwise.TestDbHelper;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.dao.DataAccessException;
import org.springframework.jdbc.core.simple.JdbcClient;

import javax.sql.DataSource;
import java.time.Duration;
import java.time.Instant;
import java.time.LocalDate;
import java.time.OffsetDateTime;
import java.time.ZoneOffset;
import java.util.UUID;

import static org.junit.jupiter.api.Assertions.*;

class RetentionCleanupTest extends AbstractIntegrationTest {

    @Autowired
    private DataSource dataSource;

    @Autowired
    private JdbcClient jdbc;

    @Autowired
    private RetentionCleanupService retentionCleanupService;

    @BeforeEach
    void setUp() {
        TestDbHelper.cleanDatabase(dataSource);
    }

    @Test
    void retentionCleanupPurgesOldReminderEventsAndOutboxWhileKeepingRecentRows() {
        UUID userId = UUID.randomUUID();
        UUID wsId = UUID.randomUUID();
        UUID appId = UUID.randomUUID();
        UUID partyId = UUID.randomUUID();

        jdbc.sql("INSERT INTO users (id, email, password_hash, email_verified_at) VALUES (:id, :email, 'hash', NOW())")
                .param("id", userId)
                .param("email", "owner-ret@example.com")
                .update();
        jdbc.sql("INSERT INTO workspaces (id, name) VALUES (:id, 'Retention WS')")
                .param("id", wsId)
                .update();
        jdbc.sql("INSERT INTO memberships (id, workspace_id, user_id, role) VALUES (:id, :ws, :uid, 'OWNER')")
                .param("id", UUID.randomUUID())
                .param("ws", wsId)
                .param("uid", userId)
                .update();
        jdbc.sql("INSERT INTO apps (id, workspace_id, name, template_key) VALUES (:id, :ws, 'Rentals', 'rental')")
                .param("id", appId)
                .param("ws", wsId)
                .update();
        jdbc.sql("INSERT INTO parties (id, workspace_id, app_id, party_type, display_name, data, definition_version, created_by, updated_by, created_at, updated_at) VALUES (:id, :ws, :app, 'tenant', 'Alice', '{}'::jsonb, 1, :uid, :uid, NOW(), NOW())")
                .param("id", partyId)
                .param("ws", wsId)
                .param("app", appId)
                .param("uid", userId)
                .update();

        Instant now = Instant.now();
        OffsetDateTime oldTime = OffsetDateTime.ofInstant(now.minus(Duration.ofDays(200)), ZoneOffset.UTC);
        OffsetDateTime recentTime = OffsetDateTime.ofInstant(now.minus(Duration.ofDays(10)), ZoneOffset.UTC);

        UUID oldOutboxId = UUID.randomUUID();
        UUID recentOutboxId = UUID.randomUUID();
        UUID queuedOldOutboxId = UUID.randomUUID();

        jdbc.sql("INSERT INTO email_outbox (id, kind, to_address, subject, body_text, status, created_at) VALUES (:id, 'REMINDER', 'a@example.com', 'S', 'B', 'SENT', :ts)")
                .param("id", oldOutboxId).param("ts", oldTime).update();
        jdbc.sql("INSERT INTO email_outbox (id, kind, to_address, subject, body_text, status, created_at) VALUES (:id, 'REMINDER', 'a@example.com', 'S', 'B', 'SENT', :ts)")
                .param("id", recentOutboxId).param("ts", recentTime).update();
        jdbc.sql("INSERT INTO email_outbox (id, kind, to_address, subject, body_text, status, created_at) VALUES (:id, 'REMINDER', 'a@example.com', 'S', 'B', 'QUEUED', :ts)")
                .param("id", queuedOldOutboxId).param("ts", oldTime).update();

        UUID oldReminderId = UUID.randomUUID();
        UUID recentReminderId = UUID.randomUUID();

        jdbc.sql("""
                INSERT INTO reminder_events (id, workspace_id, app_id, party_id, rule_id, recipient_kind, scheduled_for, status, outbox_id, message_key, created_at)
                VALUES (:id, :ws, :app, :party, 'rule-1', 'PARTY', :sf, 'QUEUED', :outbox, 'key-old', :ts)
                """)
                .param("id", oldReminderId).param("ws", wsId).param("app", appId).param("party", partyId)
                .param("sf", LocalDate.now().minusDays(200)).param("outbox", oldOutboxId).param("ts", oldTime)
                .update();
        jdbc.sql("""
                INSERT INTO reminder_events (id, workspace_id, app_id, party_id, rule_id, recipient_kind, scheduled_for, status, outbox_id, message_key, created_at)
                VALUES (:id, :ws, :app, :party, 'rule-1', 'PARTY', :sf, 'QUEUED', :outbox, 'key-new', :ts)
                """)
                .param("id", recentReminderId).param("ws", wsId).param("app", appId).param("party", partyId)
                .param("sf", LocalDate.now().minusDays(10)).param("outbox", recentOutboxId).param("ts", recentTime)
                .update();

        UUID oldAuthToken = UUID.randomUUID();
        UUID recentAuthToken = UUID.randomUUID();
        jdbc.sql("INSERT INTO auth_tokens (id, user_id, type, token_hash, expires_at, created_at) VALUES (:id, :uid, 'VERIFY', :hash, :exp, :ts)")
                .param("id", oldAuthToken).param("uid", userId).param("hash", "a".repeat(64)).param("exp", oldTime).param("ts", oldTime).update();
        jdbc.sql("INSERT INTO auth_tokens (id, user_id, type, token_hash, expires_at, created_at) VALUES (:id, :uid, 'VERIFY', :hash, :exp, :ts)")
                .param("id", recentAuthToken).param("uid", userId).param("hash", "b".repeat(64)).param("exp", OffsetDateTime.ofInstant(now.plus(Duration.ofDays(1)), ZoneOffset.UTC)).param("ts", recentTime).update();

        UUID oldRefresh = UUID.randomUUID();
        UUID recentRefresh = UUID.randomUUID();
        jdbc.sql("INSERT INTO refresh_tokens (id, user_id, family_id, token_hash, expires_at, created_at) VALUES (:id, :uid, :fam, :hash, :exp, :ts)")
                .param("id", oldRefresh).param("uid", userId).param("fam", UUID.randomUUID()).param("hash", "c".repeat(64)).param("exp", oldTime).param("ts", oldTime).update();
        jdbc.sql("INSERT INTO refresh_tokens (id, user_id, family_id, token_hash, expires_at, created_at) VALUES (:id, :uid, :fam, :hash, :exp, :ts)")
                .param("id", recentRefresh).param("uid", userId).param("fam", UUID.randomUUID()).param("hash", "d".repeat(64)).param("exp", OffsetDateTime.ofInstant(now.plus(Duration.ofDays(30)), ZoneOffset.UTC)).param("ts", recentTime).update();

        UUID oldInvite = UUID.randomUUID();
        UUID recentInvite = UUID.randomUUID();
        jdbc.sql("INSERT INTO portal_invites (id, workspace_id, app_id, party_id, email, token_hash, invited_by, expires_at, created_at) VALUES (:id, :ws, :app, :party, 'p@example.com', :hash, :uid, :exp, :ts)")
                .param("id", oldInvite).param("ws", wsId).param("app", appId).param("party", partyId).param("hash", "e".repeat(64)).param("uid", userId).param("exp", oldTime).param("ts", oldTime).update();
        jdbc.sql("INSERT INTO portal_invites (id, workspace_id, app_id, party_id, email, token_hash, invited_by, expires_at, created_at) VALUES (:id, :ws, :app, :party, 'p@example.com', :hash, :uid, :exp, :ts)")
                .param("id", recentInvite).param("ws", wsId).param("app", appId).param("party", partyId).param("hash", "f".repeat(64)).param("uid", userId).param("exp", OffsetDateTime.ofInstant(now.plus(Duration.ofDays(7)), ZoneOffset.UTC)).param("ts", recentTime).update();

        RetentionCleanupService.RetentionPurgeResult res = retentionCleanupService.purgeExpiredData();

        assertEquals(1, res.reminderEventsDeleted());
        assertEquals(1, res.emailOutboxDeleted());
        assertEquals(1, res.authTokensDeleted());
        assertEquals(1, res.refreshTokensDeleted());
        assertEquals(1, res.portalInvitesDeleted());

        assertEquals(0, countById("reminder_events", oldReminderId));
        assertEquals(1, countById("reminder_events", recentReminderId));
        assertEquals(0, countById("email_outbox", oldOutboxId));
        assertEquals(1, countById("email_outbox", recentOutboxId));
        assertEquals(1, countById("email_outbox", queuedOldOutboxId));
        assertEquals(0, countById("auth_tokens", oldAuthToken));
        assertEquals(1, countById("auth_tokens", recentAuthToken));
        assertEquals(0, countById("refresh_tokens", oldRefresh));
        assertEquals(1, countById("refresh_tokens", recentRefresh));
        assertEquals(0, countById("portal_invites", oldInvite));
        assertEquals(1, countById("portal_invites", recentInvite));
    }

    @Test
    void reminderEventsStillRejectDirectDeleteWithoutRetentionFlag() {
        UUID userId = UUID.randomUUID();
        UUID wsId = UUID.randomUUID();
        UUID appId = UUID.randomUUID();
        UUID partyId = UUID.randomUUID();
        UUID reminderId = UUID.randomUUID();

        jdbc.sql("INSERT INTO users (id, email, password_hash, email_verified_at) VALUES (:id, :email, 'hash', NOW())")
                .param("id", userId).param("email", "owner-imm@example.com").update();
        jdbc.sql("INSERT INTO workspaces (id, name) VALUES (:id, 'Imm WS')")
                .param("id", wsId).update();
        jdbc.sql("INSERT INTO memberships (id, workspace_id, user_id, role) VALUES (:id, :ws, :uid, 'OWNER')")
                .param("id", UUID.randomUUID()).param("ws", wsId).param("uid", userId).update();
        jdbc.sql("INSERT INTO apps (id, workspace_id, name, template_key) VALUES (:id, :ws, 'Rentals', 'rental')")
                .param("id", appId).param("ws", wsId).update();
        jdbc.sql("INSERT INTO parties (id, workspace_id, app_id, party_type, display_name, data, definition_version, created_by, updated_by, created_at, updated_at) VALUES (:id, :ws, :app, 'tenant', 'Bob', '{}'::jsonb, 1, :uid, :uid, NOW(), NOW())")
                .param("id", partyId).param("ws", wsId).param("app", appId).param("uid", userId).update();
        jdbc.sql("""
                INSERT INTO reminder_events (id, workspace_id, app_id, party_id, rule_id, recipient_kind, scheduled_for, status, skip_reason, message_key)
                VALUES (:id, :ws, :app, :party, 'rule-1', 'PARTY', :sf, 'SKIPPED', 'PAUSED', 'key-imm')
                """)
                .param("id", reminderId).param("ws", wsId).param("app", appId).param("party", partyId)
                .param("sf", LocalDate.now())
                .update();

        DataAccessException ex = assertThrows(DataAccessException.class, () ->
                jdbc.sql("DELETE FROM reminder_events WHERE id = :id").param("id", reminderId).update()
        );
        assertTrue(ex.getMessage().contains("reminder_events is immutable"));
    }

    private int countById(String table, UUID id) {
        return jdbc.sql("SELECT count(*) FROM " + table + " WHERE id = :id")
                .param("id", id)
                .query(Integer.class)
                .single();
    }
}
