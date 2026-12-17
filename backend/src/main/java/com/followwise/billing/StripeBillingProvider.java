package com.followwise.billing;

import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Component;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.json.JsonMapper;

import java.net.URI;
import java.net.URLEncoder;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.nio.charset.StandardCharsets;
import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.UUID;

@Component
public class StripeBillingProvider implements BillingProvider {

    private static final long MAX_TIMESTAMP_DRIFT_SECONDS = 300L;

    private final BillingProperties properties;
    private final Clock clock;
    private final HttpClient httpClient;
    private final JsonMapper jsonMapper;

    @Autowired
    public StripeBillingProvider(BillingProperties properties, Clock clock) {
        this(
                properties,
                clock,
                HttpClient.newBuilder().connectTimeout(Duration.ofSeconds(10)).build()
        );
    }

    StripeBillingProvider(BillingProperties properties, Clock clock, HttpClient httpClient) {
        this.properties = properties;
        this.clock = clock;
        this.httpClient = httpClient;
        this.jsonMapper = JsonMapper.builder().build();
    }

    @Override
    public String providerKey() {
        return "stripe";
    }

    @Override
    public String createCheckoutSession(UUID workspaceId, String customerEmail, String existingCustomerId) {
        if (properties.getApiKey().isBlank() || properties.getProPlanId().isBlank()) {
            throw new BillingNotConfiguredException("Billing provider is not configured");
        }

        String returnUrl = properties.getAppBaseUrl() + "/app/w/" + workspaceId + "/settings/billing";
        StringBuilder form = new StringBuilder();
        appendForm(form, "mode", "subscription");
        appendForm(form, "line_items[0][price]", properties.getProPlanId());
        appendForm(form, "line_items[0][quantity]", "1");
        appendForm(form, "success_url", returnUrl + "?status=success");
        appendForm(form, "cancel_url", returnUrl + "?status=cancel");
        appendForm(form, "client_reference_id", workspaceId.toString());
        appendForm(form, "metadata[workspace_id]", workspaceId.toString());
        if (existingCustomerId != null && !existingCustomerId.isBlank()) {
            appendForm(form, "customer", existingCustomerId);
        } else if (customerEmail != null && !customerEmail.isBlank()) {
            appendForm(form, "customer_email", customerEmail);
        }

        return postStripeForm("https://api.stripe.com/v1/checkout/sessions", form.toString());
    }

    @Override
    public String createPortalSession(UUID workspaceId, String customerId) {
        if (properties.getApiKey().isBlank() || customerId == null || customerId.isBlank()) {
            throw new BillingNotConfiguredException("Billing customer is not configured");
        }
        String returnUrl = properties.getAppBaseUrl() + "/app/w/" + workspaceId + "/settings/billing";
        StringBuilder form = new StringBuilder();
        appendForm(form, "customer", customerId);
        appendForm(form, "return_url", returnUrl);

        return postStripeForm("https://api.stripe.com/v1/billing_portal/sessions", form.toString());
    }

    private String postStripeForm(String uri, String body) {
        try {
            HttpRequest req = HttpRequest.newBuilder(URI.create(uri))
                    .timeout(Duration.ofSeconds(15))
                    .header("Authorization", "Bearer " + properties.getApiKey())
                    .header("Content-Type", "application/x-www-form-urlencoded")
                    .POST(HttpRequest.BodyPublishers.ofString(body))
                    .build();
            HttpResponse<String> resp = httpClient.send(req, HttpResponse.BodyHandlers.ofString());
            if (resp.statusCode() < 200 || resp.statusCode() >= 300) {
                throw new BillingProviderException("Billing provider request failed");
            }
            JsonNode root = jsonMapper.readTree(resp.body());
            String url = root.path("url").asText("");
            if (url.isBlank()) {
                throw new BillingProviderException("Billing provider returned no redirect URL");
            }
            return url;
        } catch (BillingProviderException e) {
            throw e;
        } catch (Exception e) {
            throw new BillingProviderException("Billing provider request failed", e);
        }
    }

    @Override
    public BillingWebhookEvent verifyAndParseWebhook(byte[] rawBody, Map<String, String> headers) {
        String secret = properties.getWebhookSecret();
        if (secret == null || secret.isBlank()) {
            throw new BillingWebhookVerificationException("Billing webhook secret is not configured");
        }
        String sigHeader = HmacUtils.headerIgnoreCase(headers, "Stripe-Signature");
        if (sigHeader == null || sigHeader.isBlank()) {
            throw new BillingWebhookVerificationException("Missing billing webhook signature");
        }

        String timestamp = null;
        List<String> v1Sigs = new ArrayList<>();
        for (String part : sigHeader.split(",")) {
            String[] kv = part.trim().split("=", 2);
            if (kv.length == 2) {
                if ("t".equals(kv[0])) {
                    timestamp = kv[1].trim();
                } else if ("v1".equals(kv[0])) {
                    v1Sigs.add(kv[1].trim());
                }
            }
        }
        if (timestamp == null || v1Sigs.isEmpty()) {
            throw new BillingWebhookVerificationException("Malformed billing webhook signature");
        }

        long tsSeconds;
        try {
            tsSeconds = Long.parseLong(timestamp);
        } catch (NumberFormatException e) {
            throw new BillingWebhookVerificationException("Malformed billing webhook timestamp");
        }
        long nowSeconds = Instant.now(clock).getEpochSecond();
        if (Math.abs(nowSeconds - tsSeconds) > MAX_TIMESTAMP_DRIFT_SECONDS) {
            throw new BillingWebhookVerificationException("Expired billing webhook signature");
        }

        String payload = rawBody == null ? "" : new String(rawBody, StandardCharsets.UTF_8);
        String signedPayload = timestamp + "." + payload;
        boolean matched = v1Sigs.stream().anyMatch(sig -> HmacUtils.verifyHmacSha256Hex(secret, signedPayload, sig));
        if (!matched) {
            throw new BillingWebhookVerificationException("Invalid billing webhook signature");
        }

        try {
            JsonNode root = jsonMapper.readTree(payload);
            String eventId = textOrNull(root, "id");
            String eventType = textOrNull(root, "type");
            JsonNode obj = root.path("data").path("object");

            String wsRaw = textOrNull(obj.path("metadata"), "workspace_id");
            if (wsRaw == null) {
                wsRaw = textOrNull(obj, "client_reference_id");
            }
            if (eventId == null || eventType == null || wsRaw == null) {
                throw new BillingWebhookVerificationException("Missing required webhook fields");
            }
            UUID workspaceId = UUID.fromString(wsRaw);

            String customerId = textOrNull(obj, "customer");
            String subscriptionId = textOrNull(obj, "subscription");
            if (subscriptionId == null && eventType.startsWith("customer.subscription.")) {
                subscriptionId = textOrNull(obj, "id");
            }
            String subStatus = textOrNull(obj, "status");
            Instant periodEnd = obj.hasNonNull("current_period_end")
                    ? Instant.ofEpochSecond(obj.get("current_period_end").asLong())
                    : null;

            String planTier;
            String billingStatus;
            if ("customer.subscription.deleted".equals(eventType)
                    || "canceled".equals(subStatus)
                    || "unpaid".equals(subStatus)) {
                planTier = "FREE";
                billingStatus = "CANCELED";
            } else if ("past_due".equals(subStatus)) {
                planTier = "PRO";
                billingStatus = "PAST_DUE";
            } else {
                planTier = "PRO";
                billingStatus = "ACTIVE";
            }

            return new BillingWebhookEvent(
                    eventId,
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

    private static void appendForm(StringBuilder sb, String key, String value) {
        if (!sb.isEmpty()) {
            sb.append('&');
        }
        sb.append(URLEncoder.encode(key, StandardCharsets.UTF_8));
        sb.append('=');
        sb.append(URLEncoder.encode(value, StandardCharsets.UTF_8));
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
