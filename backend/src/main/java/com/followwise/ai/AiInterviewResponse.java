package com.followwise.ai;

import tools.jackson.databind.JsonNode;

import java.util.List;

public record AiInterviewResponse(
        List<String> followUpQuestions,
        JsonNode definition,
        boolean usedFallback,
        String provider
) {}
