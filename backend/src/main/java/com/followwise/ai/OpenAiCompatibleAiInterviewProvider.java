package com.followwise.ai;

import org.springframework.stereotype.Component;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.node.ArrayNode;
import tools.jackson.databind.node.ObjectNode;

import java.util.Map;

@Component
public class OpenAiCompatibleAiInterviewProvider implements AiInterviewProvider {

    private final AiProperties properties;
    private final AiHttpSupport httpSupport;

    public OpenAiCompatibleAiInterviewProvider(AiProperties properties) {
        this.properties = properties;
        this.httpSupport = new AiHttpSupport();
    }

    @Override
    public String providerKey() {
        return "openai_compatible";
    }

    @Override
    public AiRawResult generate(AiGenerationPrompt prompt) {
        if (properties.getApiKey().isBlank()) {
            throw new AiUnavailableException("AI interview service is not configured");
        }
        String model = properties.getModel().isBlank() ? "gpt-4o-mini" : properties.getModel();
        String baseUrl = properties.getBaseUrl().isBlank()
                ? "https://api.openai.com/v1"
                : properties.getBaseUrl();

        ObjectNode payload = httpSupport.jsonMapper().createObjectNode();
        payload.put("model", model);
        payload.put("temperature", 0.2);
        ObjectNode responseFormat = payload.putObject("response_format");
        responseFormat.put("type", "json_object");

        ArrayNode messages = payload.putArray("messages");
        messages.addObject().put("role", "system").put("content", AiHttpSupport.SYSTEM_PROMPT);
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
                baseUrl + "/chat/completions",
                Map.of("Authorization", "Bearer " + properties.getApiKey()),
                bodyJson,
                properties.getApiKey()
        );

        String content = resp.path("choices").path(0).path("message").path("content").asText("");
        return httpSupport.parseProviderJsonOutput(content);
    }
}
