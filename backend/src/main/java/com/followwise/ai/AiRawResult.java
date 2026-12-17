package com.followwise.ai;

import java.util.List;

public record AiRawResult(
        List<String> followUpQuestions,
        String definitionJson
) {}
