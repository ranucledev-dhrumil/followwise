package com.followwise.ai;

public interface AiInterviewProvider {
    String providerKey();

    AiRawResult generate(AiGenerationPrompt prompt);
}
