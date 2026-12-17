package com.followwise.billing;

import java.time.Instant;

public record BillingSummaryResponse(
        String planTier,
        String billingStatus,
        String provider,
        int maxActiveApps,
        long activeAppsCount,
        Instant currentPeriodEnd,
        boolean portalAvailable
) {}
