package com.followwise.reminder;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;

@Component
@ConditionalOnProperty(name = "app.scheduler-enabled", havingValue = "true")
public class RetentionCleanupScheduler {

    private static final Logger log = LoggerFactory.getLogger(RetentionCleanupScheduler.class);

    private final RetentionCleanupService retentionCleanupService;

    public RetentionCleanupScheduler(RetentionCleanupService retentionCleanupService) {
        this.retentionCleanupService = retentionCleanupService;
    }

    @Scheduled(cron = "0 30 3 * * *", zone = "UTC")
    public void run() {
        try {
            retentionCleanupService.purgeExpiredData();
        } catch (Exception e) {
            log.error("Retention cleanup failed: {}", e.getClass().getSimpleName());
        }
    }
}
