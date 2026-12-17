package com.followwise.billing;

import java.util.Map;
import java.util.UUID;

public interface BillingProvider {
    String providerKey();

    String createCheckoutSession(UUID workspaceId, String customerEmail, String existingCustomerId);

    String createPortalSession(UUID workspaceId, String customerId);

    BillingWebhookEvent verifyAndParseWebhook(byte[] rawBody, Map<String, String> headers);
}
