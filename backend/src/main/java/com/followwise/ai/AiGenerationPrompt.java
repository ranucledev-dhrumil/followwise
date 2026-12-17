package com.followwise.ai;

import java.util.List;

public record AiGenerationPrompt(
        String businessDescription,
        List<String> answers,
        String currentDefinitionJson,
        List<String> previousValidationErrors
) {}
