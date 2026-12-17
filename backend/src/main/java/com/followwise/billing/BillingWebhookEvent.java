package com.followwise.billing;

import java.time.Instant;
import java.util.UUID;

public record BillingWebhookEvent(
        String externalEventId,
        UUID workspaceId,
        String eventType,
        String planTier,
        String billingStatus,
        String customerId,
        String subscriptionId,
        Instant currentPeriodEnd
) {}
