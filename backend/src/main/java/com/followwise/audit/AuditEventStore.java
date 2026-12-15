package com.followwise.audit;

import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Repository;

import java.sql.Timestamp;
import java.time.Instant;
import java.util.List;
import java.util.UUID;

@Repository
public class AuditEventStore {

    public static final String REMINDERS_ENABLED = "REMINDERS_ENABLED";
    public static final String REMINDERS_DISABLED = "REMINDERS_DISABLED";
    public static final String APP_ARCHIVED = "APP_ARCHIVED";
    public static final String DEFINITION_UPDATED = "DEFINITION_UPDATED";
    public static final String PARTY_ARCHIVED = "PARTY_ARCHIVED";
    public static final String PARTY_RESTORED = "PARTY_RESTORED";

    private final JdbcClient jdbcClient;

    public AuditEventStore(JdbcClient jdbcClient) {
        this.jdbcClient = jdbcClient;
    }

    public record AuditEventRecord(
            UUID id,
            UUID workspaceId,
            UUID appId,
            UUID actorUserId,
            String action,
            UUID subjectId,
            Instant createdAt
    ) {}

    public UUID record(UUID workspaceId, UUID appId, UUID actorUserId, String action, UUID subjectId) {
        UUID id = UUID.randomUUID();
        jdbcClient.sql("""
                        INSERT INTO audit_events (id, workspace_id, app_id, actor_user_id, action, subject_id)
                        VALUES (:id, :workspaceId, :appId, :actorUserId, :action, :subjectId)
                        """)
                .param("id", id)
                .param("workspaceId", workspaceId)
                .param("appId", appId)
                .param("actorUserId", actorUserId)
                .param("action", action)
                .param("subjectId", subjectId)
                .update();
        return id;
    }

    public List<AuditEventRecord> findByWorkspaceAndApp(UUID workspaceId, UUID appId) {
        String sql = appId == null
                ? """
                        SELECT id, workspace_id, app_id, actor_user_id, action, subject_id, created_at
                        FROM audit_events
                        WHERE workspace_id = :workspaceId
                        ORDER BY created_at ASC
                        """
                : """
                        SELECT id, workspace_id, app_id, actor_user_id, action, subject_id, created_at
                        FROM audit_events
                        WHERE workspace_id = :workspaceId
                          AND app_id = :appId
                        ORDER BY created_at ASC
                        """;
        var spec = jdbcClient.sql(sql).param("workspaceId", workspaceId);
        if (appId != null) {
            spec = spec.param("appId", appId);
        }
        return spec.query((rs, rowNum) -> new AuditEventRecord(
                        rs.getObject("id", UUID.class),
                        rs.getObject("workspace_id", UUID.class),
                        rs.getObject("app_id", UUID.class),
                        rs.getObject("actor_user_id", UUID.class),
                        rs.getString("action"),
                        rs.getObject("subject_id", UUID.class),
                        rs.getTimestamp("created_at") != null ? rs.getTimestamp("created_at").toInstant() : null
                ))
                .list();
    }
}
