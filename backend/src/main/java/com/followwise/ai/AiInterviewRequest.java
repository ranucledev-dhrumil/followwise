package com.followwise.ai;

import tools.jackson.databind.JsonNode;

import java.util.List;

public record AiInterviewRequest(
        String businessDescription,
        List<String> answers,
        JsonNode currentDefinition
) {}
