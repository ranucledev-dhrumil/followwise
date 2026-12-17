package com.followwise.billing;

import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Repository;

import java.sql.Timestamp;
import java.time.Instant;
import java.time.OffsetDateTime;
import java.time.ZoneOffset;
import java.util.Optional;
import java.util.UUID;

@Repository
public class BillingStore {

    private final JdbcClient jdbcClient;

    public BillingStore(JdbcClient jdbcClient) {
        this.jdbcClient = jdbcClient;
    }

    public record WorkspaceBillingRow(
            UUID workspaceId,
            String planTier,
            String billingStatus,
            String billingProvider,
            String billingCustomerId,
            String billingSubscriptionId,
            Instant currentPeriodEnd
    ) {}

    public Optional<WorkspaceBillingRow> findWorkspaceBilling(UUID workspaceId) {
        return jdbcClient.sql("""
                        SELECT id, plan_tier, billing_status, billing_provider,
                               billing_customer_id, billing_subscription_id, current_period_end
                        FROM workspaces
                        WHERE id = :wid
                        """)
                .param("wid", workspaceId)
                .query((rs, rowNum) -> {
                    Timestamp ts = rs.getTimestamp("current_period_end");
                    return new WorkspaceBillingRow(
                            rs.getObject("id", UUID.class),
                            rs.getString("plan_tier"),
                            rs.getString("billing_status"),
                            rs.getString("billing_provider"),
                            rs.getString("billing_customer_id"),
                            rs.getString("billing_subscription_id"),
                            ts != null ? ts.toInstant() : null
                    );
                })
                .optional();
    }

    public Optional<String> findUserEmail(UUID userId) {
        return jdbcClient.sql("SELECT email FROM users WHERE id = :uid")
                .param("uid", userId)
                .query(String.class)
                .optional();
    }

    public int insertBillingEventIfAbsent(
            String provider,
            String externalEventId,
            UUID workspaceId,
            String eventType
    ) {
        return jdbcClient.sql("""
                        INSERT INTO billing_events (provider, external_event_id, workspace_id, event_type)
                        VALUES (:provider, :extId, :wid, :eventType)
                        ON CONFLICT (provider, external_event_id) DO NOTHING
                        """)
                .param("provider", provider)
                .param("extId", externalEventId)
                .param("wid", workspaceId)
                .param("eventType", eventType)
                .update();
    }

    public int updateWorkspaceBilling(
            UUID workspaceId,
            String planTier,
            String billingStatus,
            String provider,
            String customerId,
            String subscriptionId,
            Instant currentPeriodEnd
    ) {
        OffsetDateTime periodEndUtc = currentPeriodEnd != null
                ? OffsetDateTime.ofInstant(currentPeriodEnd, ZoneOffset.UTC)
                : null;
        return jdbcClient.sql("""
                        UPDATE workspaces
                        SET plan_tier = :planTier,
                            billing_status = :billingStatus,
                            billing_provider = :provider,
                            billing_customer_id = COALESCE(:customerId, billing_customer_id),
                            billing_subscription_id = COALESCE(:subscriptionId, billing_subscription_id),
                            current_period_end = COALESCE(:periodEnd, current_period_end)
                        WHERE id = :wid
                        """)
                .param("planTier", planTier)
                .param("billingStatus", billingStatus)
                .param("provider", provider)
                .param("customerId", customerId)
                .param("subscriptionId", subscriptionId)
                .param("periodEnd", periodEndUtc)
                .param("wid", workspaceId)
                .update();
    }
}
