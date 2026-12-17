package com.followwise.billing;

import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Component;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.json.JsonMapper;
import tools.jackson.databind.node.ObjectNode;

import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.nio.charset.StandardCharsets;
import java.time.Duration;
import java.time.Instant;
import java.util.Base64;
import java.util.Map;
import java.util.UUID;

@Component
public class RazorpayBillingProvider implements BillingProvider {

    private final BillingProperties properties;
    private final HttpClient httpClient;
    private final JsonMapper jsonMapper;

    @Autowired
    public RazorpayBillingProvider(BillingProperties properties) {
        this(properties, HttpClient.newBuilder().connectTimeout(Duration.ofSeconds(10)).build());
    }

    RazorpayBillingProvider(BillingProperties properties, HttpClient httpClient) {
        this.properties = properties;
        this.httpClient = httpClient;
        this.jsonMapper = JsonMapper.builder().build();
    }

    @Override
    public String providerKey() {
        return "razorpay";
    }

    @Override
    public String createCheckoutSession(UUID workspaceId, String customerEmail, String existingCustomerId) {
        if (properties.getApiKey().isBlank() || properties.getApiSecret().isBlank() || properties.getProPlanId().isBlank()) {
            throw new BillingNotConfiguredException("Billing provider is not configured");
        }

        try {
            ObjectNode payload = jsonMapper.createObjectNode();
            payload.put("plan_id", properties.getProPlanId());
            payload.put("total_count", 120);
            payload.put("customer_notify", 1);
            ObjectNode notes = payload.putObject("notes");
            notes.put("workspace_id", workspaceId.toString());

            String basicAuth = Base64.getEncoder().encodeToString(
                    (properties.getApiKey() + ":" + properties.getApiSecret()).getBytes(StandardCharsets.UTF_8)
            );
            HttpRequest req = HttpRequest.newBuilder(URI.create("https://api.razorpay.com/v1/subscriptions"))
                    .timeout(Duration.ofSeconds(15))
                    .header("Authorization", "Basic " + basicAuth)
                    .header("Content-Type", "application/json")
                    .POST(HttpRequest.BodyPublishers.ofString(jsonMapper.writeValueAsString(payload)))
                    .build();

            HttpResponse<String> resp = httpClient.send(req, HttpResponse.BodyHandlers.ofString());
            if (resp.statusCode() < 200 || resp.statusCode() >= 300) {
                throw new BillingProviderException("Billing provider request failed");
            }
            JsonNode root = jsonMapper.readTree(resp.body());
            String shortUrl = root.path("short_url").asText("");
            if (shortUrl.isBlank()) {
                throw new BillingProviderException("Billing provider returned no checkout URL");
            }
            return shortUrl;
        } catch (BillingProviderException e) {
            throw e;
        } catch (Exception e) {
            throw new BillingProviderException("Billing provider request failed", e);
        }
    }

    @Override
    public String createPortalSession(UUID workspaceId, String customerId) {
        if (customerId == null || customerId.isBlank()) {
            throw new BillingNotConfiguredException("Billing customer is not configured");
        }
        return properties.getAppBaseUrl() + "/app/w/" + workspaceId + "/settings/billing?manage=razorpay";
    }

    @Override
    public BillingWebhookEvent verifyAndParseWebhook(byte[] rawBody, Map<String, String> headers) {
        String secret = properties.getWebhookSecret();
        if (secret == null || secret.isBlank()) {
            throw new BillingWebhookVerificationException("Billing webhook secret is not configured");
        }
        String sig = HmacUtils.headerIgnoreCase(headers, "X-Razorpay-Signature");
        String payload = rawBody == null ? "" : new String(rawBody, StandardCharsets.UTF_8);
        if (!HmacUtils.verifyHmacSha256Hex(secret, payload, sig)) {
            throw new BillingWebhookVerificationException("Invalid billing webhook signature");
        }

        try {
            JsonNode root = jsonMapper.readTree(payload);
            String eventType = textOrNull(root, "event");
            JsonNode subEntity = root.path("payload").path("subscription").path("entity");
            if (subEntity.isMissingNode() || subEntity.isNull()) {
                subEntity = root.path("payload").path("payment").path("entity");
            }

            String externalEventId = HmacUtils.headerIgnoreCase(headers, "X-Razorpay-Event-Id");
            if (externalEventId == null || externalEventId.isBlank()) {
                String entityId = textOrNull(subEntity, "id");
                externalEventId = entityId != null && eventType != null ? eventType + ":" + entityId : null;
            }

            String wsRaw = textOrNull(subEntity.path("notes"), "workspace_id");
            if (externalEventId == null || eventType == null || wsRaw == null) {
                throw new BillingWebhookVerificationException("Missing required webhook fields");
            }
            UUID workspaceId = UUID.fromString(wsRaw);

            String customerId = textOrNull(subEntity, "customer_id");
            String subscriptionId = textOrNull(subEntity, "id");
            Instant periodEnd = subEntity.hasNonNull("current_end")
                    ? Instant.ofEpochSecond(subEntity.get("current_end").asLong())
                    : null;

            String planTier;
            String billingStatus;
            if ("subscription.cancelled".equals(eventType)
                    || "subscription.halted".equals(eventType)
                    || "subscription.completed".equals(eventType)) {
                planTier = "FREE";
                billingStatus = "CANCELED";
            } else if ("subscription.pending".equals(eventType)) {
                planTier = "PRO";
                billingStatus = "PAST_DUE";
            } else {
                planTier = "PRO";
                billingStatus = "ACTIVE";
            }

            return new BillingWebhookEvent(
                    externalEventId,
                    workspaceId,
                    eventType,
                    planTier,
                    billingStatus,
                    customerId,
                    subscriptionId,
                    periodEnd
            );
        } catch (BillingWebhookVerificationException e) {
            throw e;
        } catch (Exception e) {
            throw new BillingWebhookVerificationException("Malformed billing webhook payload");
        }
    }

    private static String textOrNull(JsonNode node, String field) {
        if (node == null || node.isMissingNode() || node.isNull()) {
            return null;
        }
        JsonNode child = node.get(field);
        if (child == null || child.isNull()) {
            return null;
        }
        String text = child.asText();
        return text == null || text.isBlank() ? null : text;
    }
}
