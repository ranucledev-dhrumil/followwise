package com.followwise.ai;

import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;

import java.util.Locale;

@Component
public class AiProperties {

    private final String provider;
    private final String apiKey;
    private final String model;
    private final String baseUrl;
    private final int maxRequestsPerHour;

    @Autowired
    public AiProperties(
            @Value("${app.ai.provider:stub}") String provider,
            @Value("${app.ai.api-key:}") String apiKey,
            @Value("${app.ai.model:}") String model,
            @Value("${app.ai.base-url:}") String baseUrl,
            @Value("${app.ai.max-requests-per-hour:20}") int maxRequestsPerHour
    ) {
        this.provider = provider == null || provider.isBlank()
                ? "stub"
                : provider.trim().toLowerCase(Locale.ROOT);
        this.apiKey = apiKey == null ? "" : apiKey.trim();
        this.model = model == null ? "" : model.trim();
        this.baseUrl = baseUrl == null ? "" : baseUrl.trim().replaceAll("/+$", "");
        this.maxRequestsPerHour = Math.max(1, maxRequestsPerHour);
    }

    public String getProvider() {
        return provider;
    }

    public String getApiKey() {
        return apiKey;
    }

    public String getModel() {
        return model;
    }

    public String getBaseUrl() {
        return baseUrl;
    }

    public int getMaxRequestsPerHour() {
        return maxRequestsPerHour;
    }
}
