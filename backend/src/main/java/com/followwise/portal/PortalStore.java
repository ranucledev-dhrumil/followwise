package com.followwise.portal;

import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Repository;

import java.sql.Timestamp;
import java.time.Instant;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

@Repository
public class PortalStore {

    private final JdbcClient jdbcClient;

    public record PortalPartyRow(
            UUID partyId,
            UUID workspaceId,
            UUID appId,
            String appName,
            String templateKey,
            String appIcon,
            String partyType,
            String displayName,
            Instant partyArchivedAt,
            Instant appArchivedAt
    ) {
        public boolean isArchived() {
            return partyArchivedAt != null || appArchivedAt != null;
        }
    }

    public PortalStore(JdbcClient jdbcClient) {
        this.jdbcClient = jdbcClient;
    }

    public List<PortalPartyRow> findPortalPartiesByUserId(UUID userId) {
        return jdbcClient.sql("""
                SELECT p.id AS party_id, p.workspace_id, p.app_id, a.name AS app_name,
                       a.template_key, v.definition->>'icon' AS app_icon,
                       p.party_type, p.display_name, p.archived_at AS party_archived_at,
                       a.archived_at AS app_archived_at
                FROM parties p
                JOIN apps a ON a.id = p.app_id AND a.workspace_id = p.workspace_id
                LEFT JOIN app_definition_versions v ON v.app_id = a.id AND v.version = a.current_version
                WHERE p.portal_user_id = :uid
                  AND p.archived_at IS NULL
                  AND a.archived_at IS NULL
                ORDER BY p.created_at ASC, p.id ASC
                """)
                .param("uid", userId)
                .query((rs, rowNum) -> new PortalPartyRow(
                        rs.getObject("party_id", UUID.class),
                        rs.getObject("workspace_id", UUID.class),
                        rs.getObject("app_id", UUID.class),
                        rs.getString("app_name"),
                        rs.getString("template_key"),
                        rs.getString("app_icon"),
                        rs.getString("party_type"),
                        rs.getString("display_name"),
                        toInstant(rs.getTimestamp("party_archived_at")),
                        toInstant(rs.getTimestamp("app_archived_at"))
                ))
                .list();
    }

    public Optional<PortalPartyRow> findPortalPartyByIdAndUserId(UUID partyId, UUID userId) {
        return jdbcClient.sql("""
                SELECT p.id AS party_id, p.workspace_id, p.app_id, a.name AS app_name,
                       a.template_key, v.definition->>'icon' AS app_icon,
                       p.party_type, p.display_name, p.archived_at AS party_archived_at,
                       a.archived_at AS app_archived_at
                FROM parties p
                JOIN apps a ON a.id = p.app_id AND a.workspace_id = p.workspace_id
                LEFT JOIN app_definition_versions v ON v.app_id = a.id AND v.version = a.current_version
                WHERE p.id = :pid
                  AND p.portal_user_id = :uid
                """)
                .param("pid", partyId)
                .param("uid", userId)
                .query((rs, rowNum) -> new PortalPartyRow(
                        rs.getObject("party_id", UUID.class),
                        rs.getObject("workspace_id", UUID.class),
                        rs.getObject("app_id", UUID.class),
                        rs.getString("app_name"),
                        rs.getString("template_key"),
                        rs.getString("app_icon"),
                        rs.getString("party_type"),
                        rs.getString("display_name"),
                        toInstant(rs.getTimestamp("party_archived_at")),
                        toInstant(rs.getTimestamp("app_archived_at"))
                ))
                .optional();
    }

    private static Instant toInstant(Timestamp ts) {
        return ts != null ? ts.toInstant() : null;
    }
}
