package com.followwise.billing;

import org.springframework.stereotype.Component;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.json.JsonMapper;

import java.nio.charset.StandardCharsets;
import java.time.Instant;
import java.util.Map;
import java.util.UUID;

@Component
public class StubBillingProvider implements BillingProvider {

    private final BillingProperties properties;
    private final JsonMapper jsonMapper;

    public StubBillingProvider(BillingProperties properties) {
        this.properties = properties;
        this.jsonMapper = JsonMapper.builder().build();
    }

    @Override
    public String providerKey() {
        return "stub";
    }

    @Override
    public String createCheckoutSession(UUID workspaceId, String customerEmail, String existingCustomerId) {
        return properties.getAppBaseUrl() + "/app/w/" + workspaceId + "?billing=stub-checkout";
    }

    @Override
    public String createPortalSession(UUID workspaceId, String customerId) {
        return properties.getAppBaseUrl() + "/app/w/" + workspaceId + "?billing=stub-portal";
    }

    @Override
    public BillingWebhookEvent verifyAndParseWebhook(byte[] rawBody, Map<String, String> headers) {
        String payload = rawBody == null ? "" : new String(rawBody, StandardCharsets.UTF_8);
        String secret = properties.getWebhookSecret();
        if (secret != null && !secret.isBlank()) {
            String sig = HmacUtils.headerIgnoreCase(headers, "X-Stub-Signature");
            if (!HmacUtils.verifyHmacSha256Hex(secret, payload, sig)) {
                throw new BillingWebhookVerificationException("Invalid billing webhook signature");
            }
        }

        try {
            JsonNode root = jsonMapper.readTree(payload);
            String externalEventId = textOrNull(root, "externalEventId");
            String wsRaw = textOrNull(root, "workspaceId");
            String eventType = textOrNull(root, "eventType");
            String planTier = textOrNull(root, "planTier");
            String billingStatus = textOrNull(root, "billingStatus");
            String customerId = textOrNull(root, "customerId");
            String subscriptionId = textOrNull(root, "subscriptionId");
            String periodRaw = textOrNull(root, "currentPeriodEnd");

            if (externalEventId == null || wsRaw == null || eventType == null || planTier == null || billingStatus == null) {
                throw new BillingWebhookVerificationException("Malformed billing webhook payload");
            }
            UUID workspaceId = UUID.fromString(wsRaw);
            Instant currentPeriodEnd = periodRaw != null ? Instant.parse(periodRaw) : null;

            return new BillingWebhookEvent(
                    externalEventId,
                    workspaceId,
                    eventType,
                    planTier,
                    billingStatus,
                    customerId,
                    subscriptionId,
                    currentPeriodEnd
            );
        } catch (BillingWebhookVerificationException e) {
            throw e;
        } catch (Exception e) {
            throw new BillingWebhookVerificationException("Malformed billing webhook payload");
        }
    }

    private static String textOrNull(JsonNode node, String field) {
        JsonNode child = node.get(field);
        if (child == null || child.isNull()) {
            return null;
        }
        String text = child.asText();
        return text == null || text.isBlank() ? null : text;
    }
}
