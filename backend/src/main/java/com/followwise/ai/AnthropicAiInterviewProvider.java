package com.followwise.ai;

import org.springframework.stereotype.Component;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.node.ArrayNode;
import tools.jackson.databind.node.ObjectNode;

import java.util.Map;

@Component
public class AnthropicAiInterviewProvider implements AiInterviewProvider {

    private final AiProperties properties;
    private final AiHttpSupport httpSupport;

    public AnthropicAiInterviewProvider(AiProperties properties) {
        this.properties = properties;
        this.httpSupport = new AiHttpSupport();
    }

    @Override
    public String providerKey() {
        return "anthropic";
    }

    @Override
    public AiRawResult generate(AiGenerationPrompt prompt) {
        if (properties.getApiKey().isBlank()) {
            throw new AiUnavailableException("AI interview service is not configured");
        }
        String model = properties.getModel().isBlank() ? "claude-3-5-haiku-latest" : properties.getModel();
        String baseUrl = properties.getBaseUrl().isBlank()
                ? "https://api.anthropic.com"
                : properties.getBaseUrl();

        ObjectNode payload = httpSupport.jsonMapper().createObjectNode();
        payload.put("model", model);
        payload.put("max_tokens", 2048);
        payload.put("system", AiHttpSupport.SYSTEM_PROMPT);
        ArrayNode messages = payload.putArray("messages");
        messages.addObject().put("role", "user").put("content", httpSupport.buildUserPrompt(prompt));

        String bodyJson;
        try {
            bodyJson = httpSupport.jsonMapper().writeValueAsString(payload);
        } catch (Exception e) {
            throw new AiUnavailableException("AI interview service is temporarily unavailable");
        }

        JsonNode resp = httpSupport.postJson(
                providerKey(),
                model,
                baseUrl + "/v1/messages",
                Map.of(
                        "x-api-key", properties.getApiKey(),
                        "anthropic-version", "2023-06-01"
                ),
                bodyJson,
                properties.getApiKey()
        );

        String content = resp.path("content").path(0).path("text").asText("");
        return httpSupport.parseProviderJsonOutput(content);
    }
}
