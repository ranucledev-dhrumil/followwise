package com.followwise.ai;

import com.followwise.appdef.TemplateRegistry;
import org.springframework.stereotype.Component;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.json.JsonMapper;
import tools.jackson.databind.node.ObjectNode;

import java.util.List;
import java.util.Locale;

@Component
public class StubAiInterviewProvider implements AiInterviewProvider {

    private final TemplateRegistry templateRegistry;
    private final JsonMapper jsonMapper;

    public StubAiInterviewProvider(TemplateRegistry templateRegistry) {
        this.templateRegistry = templateRegistry;
        this.jsonMapper = JsonMapper.builder().build();
    }

    @Override
    public String providerKey() {
        return "stub";
    }

    @Override
    public AiRawResult generate(AiGenerationPrompt prompt) {
        String desc = prompt.businessDescription() == null
                ? ""
                : prompt.businessDescription().toLowerCase(Locale.ROOT);

        String templateKey;
        List<String> questions;
        if (desc.contains("tutor") || desc.contains("student") || desc.contains("class") || desc.contains("music") || desc.contains("lesson")) {
            templateKey = "tutor-class-manager";
            questions = List.of(
                    "Do you charge tuition monthly or per term?",
                    "Do you require signed enrollment waivers from parents or students?"
            );
        } else if (desc.contains("doc") || desc.contains("client") || desc.contains("tax") || desc.contains("checklist") || desc.contains("onboard")) {
            templateKey = "client-document-tracker";
            questions = List.of(
                    "Which documents do you collect from every new client?",
                    "Do any client documents expire annually?"
            );
        } else {
            templateKey = "rental-property-manager";
            questions = List.of(
                    "What day of the month is rent typically due?",
                    "Do you charge a flat late fee after a grace period?"
            );
        }

        JsonNode tpl = templateRegistry.getTemplate(templateKey)
                .orElseThrow(() -> new IllegalStateException("Missing template " + templateKey));
        ObjectNode copy = (ObjectNode) tpl.deepCopy();
        if (prompt.businessDescription() != null && !prompt.businessDescription().isBlank()) {
            String baseName = tpl.path("name").asText("My App");
            if (desc.contains("studio")) {
                copy.put("name", "Studio Tracker");
            } else {
                copy.put("name", baseName);
            }
        }

        try {
            return new AiRawResult(questions, jsonMapper.writeValueAsString(copy));
        } catch (Exception e) {
            throw new IllegalStateException("Failed to serialize stub definition", e);
        }
    }
}
