package com.followwise.billing;

import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;

import java.util.Locale;

@Component
public class BillingProperties {

    private final String provider;
    private final String apiKey;
    private final String apiSecret;
    private final String webhookSecret;
    private final String proPlanId;
    private final int freeMaxApps;
    private final int proMaxApps;
    private final String appBaseUrl;

    @Autowired
    public BillingProperties(
            @Value("${app.billing.provider:stub}") String provider,
            @Value("${app.billing.api-key:}") String apiKey,
            @Value("${app.billing.api-secret:}") String apiSecret,
            @Value("${app.billing.webhook-secret:}") String webhookSecret,
            @Value("${app.billing.pro-plan-id:}") String proPlanId,
            @Value("${app.billing.free-max-apps:5}") int freeMaxApps,
            @Value("${app.billing.pro-max-apps:25}") int proMaxApps,
            @Value("${app.base-url:http://localhost:3000}") String appBaseUrl
    ) {
        this.provider = provider == null || provider.isBlank()
                ? "stub"
                : provider.trim().toLowerCase(Locale.ROOT);
        this.apiKey = apiKey == null ? "" : apiKey.trim();
        this.apiSecret = apiSecret == null ? "" : apiSecret.trim();
        this.webhookSecret = webhookSecret == null ? "" : webhookSecret.trim();
        this.proPlanId = proPlanId == null ? "" : proPlanId.trim();
        this.freeMaxApps = Math.max(1, freeMaxApps);
        this.proMaxApps = Math.max(this.freeMaxApps, proMaxApps);
        this.appBaseUrl = appBaseUrl == null || appBaseUrl.isBlank()
                ? "http://localhost:3000"
                : appBaseUrl.trim().replaceAll("/+$", "");
    }

    public String getProvider() {
        return provider;
    }

    public String getApiKey() {
        return apiKey;
    }

    public String getApiSecret() {
        return apiSecret;
    }

    public String getWebhookSecret() {
        return webhookSecret;
    }

    public String getProPlanId() {
        return proPlanId;
    }

    public int getFreeMaxApps() {
        return freeMaxApps;
    }

    public int getProMaxApps() {
        return proMaxApps;
    }

    public String getAppBaseUrl() {
        return appBaseUrl;
    }

    public int maxActiveAppsForPlan(String planTier) {
        return "PRO".equals(planTier) ? proMaxApps : freeMaxApps;
    }
}
