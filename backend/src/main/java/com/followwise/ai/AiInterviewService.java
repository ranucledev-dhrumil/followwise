package com.followwise.ai;

import com.followwise.appdef.AppDefinitionValidator;
import com.followwise.appdef.TemplateRegistry;
import com.followwise.appdef.TransitionValidator;
import com.followwise.appdef.ValidationError;
import com.followwise.audit.AuditEventStore;
import com.followwise.workspace.AccessService;
import com.followwise.workspace.Permission;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.json.JsonMapper;

import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.UUID;
import java.util.function.Function;
import java.util.stream.Collectors;

@Service
public class AiInterviewService {

    private static final Logger log = LoggerFactory.getLogger(AiInterviewService.class);
    public static final String AI_INTERVIEW_RUN = "AI_INTERVIEW_RUN";

    private final Map<String, AiInterviewProvider> providersByKey;
    private final AiProperties properties;
    private final AiRateLimiter rateLimiter;
    private final AccessService accessService;
    private final AppDefinitionValidator appDefinitionValidator;
    private final TransitionValidator transitionValidator;
    private final TemplateRegistry templateRegistry;
    private final AuditEventStore auditEventStore;
    private final JsonMapper jsonMapper;

    public AiInterviewService(
            List<AiInterviewProvider> providers,
            AiProperties properties,
            AiRateLimiter rateLimiter,
            AccessService accessService,
            AppDefinitionValidator appDefinitionValidator,
            TransitionValidator transitionValidator,
            TemplateRegistry templateRegistry,
            AuditEventStore auditEventStore
    ) {
        this.providersByKey = providers.stream()
                .collect(Collectors.toUnmodifiableMap(AiInterviewProvider::providerKey, Function.identity()));
        this.properties = properties;
        this.rateLimiter = rateLimiter;
        this.accessService = accessService;
        this.appDefinitionValidator = appDefinitionValidator;
        this.transitionValidator = transitionValidator;
        this.templateRegistry = templateRegistry;
        this.auditEventStore = auditEventStore;
        this.jsonMapper = JsonMapper.builder().build();
    }

    @Transactional
    public AiInterviewResponse previewInterview(UUID workspaceId, UUID userId, AiInterviewRequest request) {
        accessService.requirePermission(workspaceId, userId, Permission.MANAGE_APPS);

        if (request == null || request.businessDescription() == null
                || request.businessDescription().isBlank()
                || request.businessDescription().length() > 4000) {
            throw new AiBadRequestException("Business description must be between 1 and 4000 characters");
        }

        rateLimiter.checkAndRecord(userId);

        AiInterviewProvider provider = providersByKey.get(properties.getProvider());
        if (provider == null) {
            throw new AiUnavailableException("AI interview service is not configured");
        }

        String currentDefJson = null;
        if (request.currentDefinition() != null && !request.currentDefinition().isNull()) {
            try {
                currentDefJson = jsonMapper.writeValueAsString(request.currentDefinition());
            } catch (Exception e) {
                throw new AiBadRequestException("Invalid currentDefinition");
            }
        }

        AiGenerationPrompt firstPrompt = new AiGenerationPrompt(
                request.businessDescription(),
                request.answers() == null ? List.of() : request.answers(),
                currentDefJson,
                List.of()
        );

        AiRawResult raw = provider.generate(firstPrompt);
        List<ValidationError> errors = validateDefinition(raw.definitionJson(), request.currentDefinition());

        if (!errors.isEmpty()) {
            List<String> errorStrings = errors.stream()
                    .map(e -> e.path() + ": " + e.message())
                    .toList();
            AiGenerationPrompt retryPrompt = new AiGenerationPrompt(
                    request.businessDescription(),
                    request.answers() == null ? List.of() : request.answers(),
                    currentDefJson,
                    errorStrings
            );
            raw = provider.generate(retryPrompt);
            errors = validateDefinition(raw.definitionJson(), request.currentDefinition());
        }

        boolean usedFallback = false;
        JsonNode definitionNode;
        if (errors.isEmpty()) {
            try {
                definitionNode = jsonMapper.readTree(raw.definitionJson());
            } catch (Exception e) {
                log.warn("AI interview output failed JSON parsing after validation; falling back to template: provider={}",
                        provider.providerKey());
                definitionNode = fallbackTemplate(request.businessDescription());
                usedFallback = true;
            }
        } else {
            String errorSummary = errors.stream()
                    .map(e -> e.path() + ": " + e.message())
                    .collect(Collectors.joining("; "));
            log.warn("AI interview output failed validation after retry; falling back to template: provider={}, errors={}",
                    provider.providerKey(), errorSummary);
            definitionNode = fallbackTemplate(request.businessDescription());
            usedFallback = true;
        }

        auditEventStore.record(workspaceId, null, userId, AI_INTERVIEW_RUN, workspaceId);

        List<String> questions = usedFallback || raw.followUpQuestions() == null
                ? List.of()
                : raw.followUpQuestions();
        return new AiInterviewResponse(questions, definitionNode, usedFallback, provider.providerKey());
    }

    private List<ValidationError> validateDefinition(String definitionJson, JsonNode currentDefinition) {
        List<ValidationError> errors = appDefinitionValidator.validate(definitionJson);
        if (!errors.isEmpty()) {
            return errors;
        }
        if (currentDefinition != null && !currentDefinition.isNull()) {
            try {
                JsonNode nextDef = jsonMapper.readTree(definitionJson);
                return transitionValidator.validateTransition(currentDefinition, nextDef);
            } catch (Exception e) {
                return List.of(new ValidationError("#", "invalid JSON syntax"));
            }
        }
        return List.of();
    }

    private JsonNode fallbackTemplate(String businessDescription) {
        String desc = businessDescription.toLowerCase(Locale.ROOT);
        String key;
        if (desc.contains("tutor") || desc.contains("student") || desc.contains("class") || desc.contains("music") || desc.contains("lesson")) {
            key = "tutor-class-manager";
        } else if (desc.contains("doc") || desc.contains("client") || desc.contains("tax") || desc.contains("checklist")) {
            key = "client-document-tracker";
        } else {
            key = "rental-property-manager";
        }
        return templateRegistry.getTemplate(key)
                .orElseThrow(() -> new IllegalStateException("Missing fallback template " + key));
    }
}
