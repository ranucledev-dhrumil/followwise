package com.followwise.portal;

import org.springframework.jdbc.core.RowMapper;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Repository;

import java.sql.Timestamp;
import java.time.Instant;
import java.util.Optional;
import java.util.UUID;

@Repository
public class PortalInviteStore {

    private final JdbcClient jdbcClient;

    public record PortalInviteRecord(
            UUID id,
            UUID workspaceId,
            UUID appId,
            UUID partyId,
            String email,
            String tokenHash,
            UUID invitedBy,
            Instant expiresAt,
            Instant acceptedAt,
            Instant revokedAt,
            Instant createdAt
    ) {
        public boolean isPending(Instant now) {
            return acceptedAt == null && revokedAt == null && expiresAt.isAfter(now);
        }
    }

    private static final RowMapper<PortalInviteRecord> ROW_MAPPER = (rs, rowNum) -> new PortalInviteRecord(
            rs.getObject("id", UUID.class),
            rs.getObject("workspace_id", UUID.class),
            rs.getObject("app_id", UUID.class),
            rs.getObject("party_id", UUID.class),
            rs.getString("email"),
            rs.getString("token_hash"),
            rs.getObject("invited_by", UUID.class),
            toInstant(rs.getTimestamp("expires_at")),
            toInstant(rs.getTimestamp("accepted_at")),
            toInstant(rs.getTimestamp("revoked_at")),
            toInstant(rs.getTimestamp("created_at"))
    );

    private static Instant toInstant(Timestamp ts) {
        return ts != null ? ts.toInstant() : null;
    }

    public PortalInviteStore(JdbcClient jdbcClient) {
        this.jdbcClient = jdbcClient;
    }

    public int revokeUnusedForParty(UUID workspaceId, UUID appId, UUID partyId, Instant now) {
        return jdbcClient.sql("""
                UPDATE portal_invites
                SET revoked_at = :now
                WHERE workspace_id = :wid
                  AND app_id = :aid
                  AND party_id = :pid
                  AND accepted_at IS NULL
                  AND revoked_at IS NULL
                """)
                .param("now", Timestamp.from(now))
                .param("wid", workspaceId)
                .param("aid", appId)
                .param("pid", partyId)
                .update();
    }

    public void insertInvite(
            UUID id,
            UUID workspaceId,
            UUID appId,
            UUID partyId,
            String email,
            String tokenHash,
            UUID invitedBy,
            Instant expiresAt,
            Instant now
    ) {
        jdbcClient.sql("""
                INSERT INTO portal_invites (id, workspace_id, app_id, party_id, email, token_hash, invited_by, expires_at, created_at)
                VALUES (:id, :wid, :aid, :pid, :email, :tokenHash, :invitedBy, :expiresAt, :now)
                """)
                .param("id", id)
                .param("wid", workspaceId)
                .param("aid", appId)
                .param("pid", partyId)
                .param("email", email)
                .param("tokenHash", tokenHash)
                .param("invitedBy", invitedBy)
                .param("expiresAt", Timestamp.from(expiresAt))
                .param("now", Timestamp.from(now))
                .update();
    }

    public Optional<PortalInviteRecord> findLatestByParty(UUID workspaceId, UUID appId, UUID partyId) {
        return jdbcClient.sql("""
                SELECT id, workspace_id, app_id, party_id, email, token_hash, invited_by,
                       expires_at, accepted_at, revoked_at, created_at
                FROM portal_invites
                WHERE workspace_id = :wid AND app_id = :aid AND party_id = :pid
                ORDER BY created_at DESC
                LIMIT 1
                """)
                .param("wid", workspaceId)
                .param("aid", appId)
                .param("pid", partyId)
                .query(ROW_MAPPER)
                .optional();
    }

    public Optional<PortalInviteRecord> findByTokenHash(String tokenHash) {
        return jdbcClient.sql("""
                SELECT id, workspace_id, app_id, party_id, email, token_hash, invited_by,
                       expires_at, accepted_at, revoked_at, created_at
                FROM portal_invites
                WHERE token_hash = :hash
                """)
                .param("hash", tokenHash)
                .query(ROW_MAPPER)
                .optional();
    }

    public int markAccepted(UUID workspaceId, UUID inviteId, Instant now) {
        return jdbcClient.sql("""
                UPDATE portal_invites
                SET accepted_at = :now
                WHERE workspace_id = :wid AND id = :id AND accepted_at IS NULL
                """)
                .param("now", Timestamp.from(now))
                .param("wid", workspaceId)
                .param("id", inviteId)
                .update();
    }
}
