package com.followwise.billing;

public record BillingWebhookResponse(boolean received, boolean duplicate) {}
