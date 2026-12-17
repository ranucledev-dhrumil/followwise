package com.followwise.billing;

import org.junit.jupiter.api.Test;

import java.nio.charset.StandardCharsets;
import java.time.Clock;
import java.time.Instant;
import java.time.ZoneOffset;
import java.util.Map;
import java.util.UUID;

import static org.junit.jupiter.api.Assertions.*;

class BillingProviderTest {

    @Test
    void stripeWebhookRejectsTamperedSignatureAndAcceptsValidHmac() {
        String secret = "whsec_test_stripe_secret";
        Instant fixedNow = Instant.parse("2026-12-17T10:00:00Z");
        Clock clock = Clock.fixed(fixedNow, ZoneOffset.UTC);
        BillingProperties props = new BillingProperties("stripe", "", "", secret, "", 5, 25, "http://localhost:3000");
        StripeBillingProvider provider = new StripeBillingProvider(props, clock);

        UUID wsId = UUID.randomUUID();
        String body = """
                {
                  "id": "evt_stripe_123",
                  "type": "checkout.session.completed",
                  "data": {
                    "object": {
                      "client_reference_id": "%s",
                      "customer": "cus_123",
                      "subscription": "sub_123"
                    }
                  }
                }
                """.formatted(wsId);
        byte[] rawBody = body.getBytes(StandardCharsets.UTF_8);

        long ts = fixedNow.getEpochSecond();
        String validSig = HmacUtils.hmacSha256Hex(secret, ts + "." + body);
        String header = "t=" + ts + ",v1=" + validSig;

        BillingWebhookEvent event = provider.verifyAndParseWebhook(rawBody, Map.of("Stripe-Signature", header));
        assertEquals("evt_stripe_123", event.externalEventId());
        assertEquals(wsId, event.workspaceId());
        assertEquals("PRO", event.planTier());
        assertEquals("ACTIVE", event.billingStatus());
        assertEquals("cus_123", event.customerId());
        assertEquals("sub_123", event.subscriptionId());

        // Tampered body must be rejected
        byte[] tamperedBody = body.replace("evt_stripe_123", "evt_stripe_999").getBytes(StandardCharsets.UTF_8);
        assertThrows(BillingWebhookVerificationException.class, () ->
                provider.verifyAndParseWebhook(tamperedBody, Map.of("Stripe-Signature", header))
        );

        // Tampered signature must be rejected
        String badHeader = "t=" + ts + ",v1=" + "0".repeat(64);
        assertThrows(BillingWebhookVerificationException.class, () ->
                provider.verifyAndParseWebhook(rawBody, Map.of("Stripe-Signature", badHeader))
        );
    }

    @Test
    void razorpayWebhookRejectsTamperedSignatureAndAcceptsValidHmac() {
        String secret = "rzp_whsec_test_secret";
        BillingProperties props = new BillingProperties("razorpay", "", "", secret, "", 5, 25, "http://localhost:3000");
        RazorpayBillingProvider provider = new RazorpayBillingProvider(props);

        UUID wsId = UUID.randomUUID();
        String body = """
                {
                  "event": "subscription.activated",
                  "payload": {
                    "subscription": {
                      "entity": {
                        "id": "sub_rzp_456",
                        "customer_id": "cust_rzp_456",
                        "current_end": 1798000000,
                        "notes": {
                          "workspace_id": "%s"
                        }
                      }
                    }
                  }
                }
                """.formatted(wsId);
        byte[] rawBody = body.getBytes(StandardCharsets.UTF_8);
        String validSig = HmacUtils.hmacSha256Hex(secret, body);

        BillingWebhookEvent event = provider.verifyAndParseWebhook(
                rawBody,
                Map.of(
                        "X-Razorpay-Signature", validSig,
                        "X-Razorpay-Event-Id", "evt_rzp_1"
                )
        );
        assertEquals("evt_rzp_1", event.externalEventId());
        assertEquals(wsId, event.workspaceId());
        assertEquals("PRO", event.planTier());
        assertEquals("ACTIVE", event.billingStatus());
        assertEquals("cust_rzp_456", event.customerId());
        assertEquals("sub_rzp_456", event.subscriptionId());
        assertEquals(Instant.ofEpochSecond(1798000000L), event.currentPeriodEnd());

        // Tampered body must be rejected
        byte[] tamperedBody = body.replace("sub_rzp_456", "sub_rzp_999").getBytes(StandardCharsets.UTF_8);
        assertThrows(BillingWebhookVerificationException.class, () ->
                provider.verifyAndParseWebhook(tamperedBody, Map.of("X-Razorpay-Signature", validSig))
        );

        // Tampered signature must be rejected
        assertThrows(BillingWebhookVerificationException.class, () ->
                provider.verifyAndParseWebhook(rawBody, Map.of("X-Razorpay-Signature", "f".repeat(64)))
        );
    }
}
