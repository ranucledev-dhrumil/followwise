package com.followwise.reminder;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Service;
import org.springframework.transaction.support.TransactionTemplate;

import java.time.Duration;
import java.time.Instant;
import java.time.OffsetDateTime;
import java.time.ZoneOffset;

@Service
public class RetentionCleanupService {

    private static final Logger log = LoggerFactory.getLogger(RetentionCleanupService.class);

    private final JdbcClient jdbc;
    private final TransactionTemplate transactionTemplate;
    private final int retentionDays;

    public RetentionCleanupService(
            JdbcClient jdbc,
            TransactionTemplate transactionTemplate,
            @Value("${app.retention.days:180}") int retentionDays
    ) {
        this.jdbc = jdbc;
        this.transactionTemplate = transactionTemplate;
        this.retentionDays = Math.max(1, retentionDays);
    }

    public RetentionPurgeResult purgeExpiredData() {
        Instant cutoff = Instant.now().minus(Duration.ofDays(retentionDays));
        return purgeOlderThan(cutoff);
    }

    public RetentionPurgeResult purgeOlderThan(Instant cutoff) {
        OffsetDateTime cutoffUtc = OffsetDateTime.ofInstant(cutoff, ZoneOffset.UTC);

        RetentionPurgeResult result = transactionTemplate.execute(status -> {
            jdbc.sql("SET LOCAL app.retention_purge = 'on'").update();

            int reminderEventsDeleted = jdbc.sql("""
                    DELETE FROM reminder_events
                    WHERE created_at < :cutoff
                    """)
                    .param("cutoff", cutoffUtc)
                    .update();

            int emailOutboxDeleted = jdbc.sql("""
                    DELETE FROM email_outbox
                    WHERE status IN ('SENT', 'FAILED')
                      AND created_at < :cutoff
                      AND NOT EXISTS (
                          SELECT 1 FROM reminder_events re
                          WHERE re.outbox_id = email_outbox.id
                      )
                    """)
                    .param("cutoff", cutoffUtc)
                    .update();

            int authTokensDeleted = jdbc.sql("""
                    DELETE FROM auth_tokens
                    WHERE expires_at < :cutoff
                       OR (used_at IS NOT NULL AND used_at < :cutoff)
                    """)
                    .param("cutoff", cutoffUtc)
                    .update();

            int refreshTokensDeleted = jdbc.sql("""
                    DELETE FROM refresh_tokens
                    WHERE expires_at < :cutoff
                       OR (used_at IS NOT NULL AND used_at < :cutoff)
                       OR (revoked_at IS NOT NULL AND revoked_at < :cutoff)
                    """)
                    .param("cutoff", cutoffUtc)
                    .update();

            int portalInvitesDeleted = jdbc.sql("""
                    DELETE FROM portal_invites
                    WHERE expires_at < :cutoff
                       OR (accepted_at IS NOT NULL AND accepted_at < :cutoff)
                       OR (revoked_at IS NOT NULL AND revoked_at < :cutoff)
                    """)
                    .param("cutoff", cutoffUtc)
                    .update();

            return new RetentionPurgeResult(
                    reminderEventsDeleted,
                    emailOutboxDeleted,
                    authTokensDeleted,
                    refreshTokensDeleted,
                    portalInvitesDeleted
            );
        });

        RetentionPurgeResult safeResult = result != null
                ? result
                : new RetentionPurgeResult(0, 0, 0, 0, 0);
        log.info("Retention cleanup completed: reminderEvents={}, emailOutbox={}, authTokens={}, refreshTokens={}, portalInvites={}",
                safeResult.reminderEventsDeleted(),
                safeResult.emailOutboxDeleted(),
                safeResult.authTokensDeleted(),
                safeResult.refreshTokensDeleted(),
                safeResult.portalInvitesDeleted());
        return safeResult;
    }

    public record RetentionPurgeResult(
            int reminderEventsDeleted,
            int emailOutboxDeleted,
            int authTokensDeleted,
            int refreshTokensDeleted,
            int portalInvitesDeleted
    ) {}
}
