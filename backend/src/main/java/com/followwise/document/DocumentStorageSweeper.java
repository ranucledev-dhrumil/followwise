package com.followwise.document;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Service;

import java.time.Clock;
import java.util.List;

@Service
public class DocumentStorageSweeper {

    private static final Logger log = LoggerFactory.getLogger(DocumentStorageSweeper.class);
    private static final int BATCH_SIZE = 50;

    private final StorageCleanupStore storageCleanupStore;
    private final DocumentStorage documentStorage;
    private final Clock clock;

    public DocumentStorageSweeper(
            StorageCleanupStore storageCleanupStore,
            DocumentStorage documentStorage,
            Clock clock
    ) {
        this.storageCleanupStore = storageCleanupStore;
        this.documentStorage = documentStorage;
        this.clock = clock;
    }

    public void enqueue(String storageKey) {
        if (storageKey == null || storageKey.isBlank()) {
            return;
        }
        try {
            storageCleanupStore.enqueue(storageKey);
        } catch (Exception e) {
            log.warn("Failed to enqueue orphan storage key: {}", e.getClass().getSimpleName());
        }
    }

    @Scheduled(fixedDelay = 900_000L, initialDelay = 60_000L)
    public void sweepPendingDeletions() {
        sweepBatch(BATCH_SIZE);
    }

    public SweepResult sweepBatch(int limit) {
        List<StorageCleanupStore.PendingCleanupItem> pending = storageCleanupStore.findPending(limit);
        int deleted = 0;
        int failed = 0;
        for (StorageCleanupStore.PendingCleanupItem item : pending) {
            try {
                documentStorage.delete(item.storageKey());
                storageCleanupStore.deleteById(item.id());
                deleted++;
            } catch (Exception e) {
                storageCleanupStore.markAttemptFailed(item.id(), clock.instant());
                failed++;
                log.warn("Storage cleanup retry failed: {}", e.getClass().getSimpleName());
            }
        }
        if (deleted > 0 || failed > 0) {
            log.info("Storage cleanup sweep completed: deleted={}, failed={}", deleted, failed);
        }
        return new SweepResult(deleted, failed);
    }

    public record SweepResult(int deleted, int failed) {}
}
