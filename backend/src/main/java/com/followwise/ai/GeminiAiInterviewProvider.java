package com.followwise.ai;

import org.springframework.stereotype.Component;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.node.ArrayNode;
import tools.jackson.databind.node.ObjectNode;

import java.util.Map;

@Component
public class GeminiAiInterviewProvider implements AiInterviewProvider {

    private final AiProperties properties;
    private final AiHttpSupport httpSupport;

    public GeminiAiInterviewProvider(AiProperties properties) {
        this.properties = properties;
        this.httpSupport = new AiHttpSupport();
    }

    @Override
    public String providerKey() {
        return "gemini";
    }

    @Override
    public AiRawResult generate(AiGenerationPrompt prompt) {
        if (properties.getApiKey().isBlank()) {
            throw new AiUnavailableException("AI interview service is not configured");
        }
        String model = properties.getModel().isBlank() ? "gemini-2.5-flash" : properties.getModel();
        String baseUrl = properties.getBaseUrl().isBlank()
                ? "https://generativelanguage.googleapis.com"
                : properties.getBaseUrl();

        ObjectNode payload = httpSupport.jsonMapper().createObjectNode();
        ObjectNode sys = payload.putObject("systemInstruction");
        sys.putArray("parts").addObject().put("text", AiHttpSupport.SYSTEM_PROMPT);

        ArrayNode contents = payload.putArray("contents");
        contents.addObject()
                .put("role", "user")
                .putArray("parts")
                .addObject()
                .put("text", httpSupport.buildUserPrompt(prompt));

        ObjectNode genConfig = payload.putObject("generationConfig");
        genConfig.put("responseMimeType", "application/json");
        genConfig.put("temperature", 0.2);

        String bodyJson;
        try {
            bodyJson = httpSupport.jsonMapper().writeValueAsString(payload);
        } catch (Exception e) {
            throw new AiUnavailableException("AI interview service is temporarily unavailable");
        }

        JsonNode resp = httpSupport.postJson(
                providerKey(),
                model,
                baseUrl + "/v1beta/models/" + model + ":generateContent",
                Map.of("x-goog-api-key", properties.getApiKey()),
                bodyJson,
                properties.getApiKey()
        );

        String content = resp.path("candidates").path(0).path("content").path("parts").path(0).path("text").asText("");
        return httpSupport.parseProviderJsonOutput(content);
    }
}
