package com.followwise.document;

import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Repository;

import java.time.Instant;
import java.time.OffsetDateTime;
import java.time.ZoneOffset;
import java.util.List;
import java.util.UUID;

@Repository
public class StorageCleanupStore {

    private final JdbcClient jdbc;

    public StorageCleanupStore(JdbcClient jdbc) {
        this.jdbc = jdbc;
    }

    public void enqueue(String storageKey) {
        jdbc.sql("""
                INSERT INTO storage_cleanup_queue (storage_key)
                VALUES (:key)
                ON CONFLICT (storage_key) DO NOTHING
                """)
                .param("key", storageKey)
                .update();
    }

    public List<PendingCleanupItem> findPending(int limit) {
        return jdbc.sql("""
                SELECT id, storage_key, attempts
                FROM storage_cleanup_queue
                ORDER BY created_at ASC, id ASC
                LIMIT :limit
                """)
                .param("limit", limit)
                .query((rs, rowNum) -> new PendingCleanupItem(
                        rs.getObject("id", UUID.class),
                        rs.getString("storage_key"),
                        rs.getInt("attempts")
                ))
                .list();
    }

    public void deleteById(UUID id) {
        jdbc.sql("DELETE FROM storage_cleanup_queue WHERE id = :id")
                .param("id", id)
                .update();
    }

    public void markAttemptFailed(UUID id, Instant attemptedAt) {
        jdbc.sql("""
                UPDATE storage_cleanup_queue
                SET attempts = attempts + 1,
                    last_attempt_at = :attemptedAt
                WHERE id = :id
                """)
                .param("id", id)
                .param("attemptedAt", OffsetDateTime.ofInstant(attemptedAt, ZoneOffset.UTC))
                .update();
    }

    public record PendingCleanupItem(UUID id, String storageKey, int attempts) {}
}
