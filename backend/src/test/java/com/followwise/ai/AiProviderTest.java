package com.followwise.ai;

import ch.qos.logback.classic.Logger;
import ch.qos.logback.classic.spi.ILoggingEvent;
import ch.qos.logback.core.read.ListAppender;
import com.followwise.appdef.AppDefinitionValidator;
import com.followwise.appdef.TemplateRegistry;
import com.followwise.appdef.ValidationError;
import com.sun.net.httpserver.HttpServer;
import org.junit.jupiter.api.Test;
import org.slf4j.LoggerFactory;

import java.net.InetSocketAddress;
import java.nio.charset.StandardCharsets;
import java.util.List;

import static org.junit.jupiter.api.Assertions.*;

class AiProviderTest {

    @Test
    void providerHttpErrorLogsProviderModelAndStatusWithoutSecret() throws Exception {
        String secretKey = "sk-super-secret-do-not-log-12345";
        HttpServer server = HttpServer.create(new InetSocketAddress(0), 0);
        server.createContext("/chat/completions", exchange -> {
            byte[] resp = ("{\"error\":{\"message\":\"Incorrect API key provided: " + secretKey + "\"}}")
                    .getBytes(StandardCharsets.UTF_8);
            exchange.getResponseHeaders().set("Content-Type", "application/json");
            exchange.sendResponseHeaders(401, resp.length);
            exchange.getResponseBody().write(resp);
            exchange.close();
        });
        server.start();

        Logger logger = (Logger) LoggerFactory.getLogger(AiHttpSupport.class);
        ListAppender<ILoggingEvent> appender = new ListAppender<>();
        appender.start();
        logger.addAppender(appender);

        try {
            int port = server.getAddress().getPort();
            AiProperties props = new AiProperties(
                    "openai_compatible",
                    secretKey,
                    "gpt-4o-test",
                    "http://127.0.0.1:" + port,
                    20
            );
            OpenAiCompatibleAiInterviewProvider provider = new OpenAiCompatibleAiInterviewProvider(props);

            AiGenerationPrompt prompt = new AiGenerationPrompt("Music school", List.of(), null, List.of());
            assertThrows(AiUnavailableException.class, () -> provider.generate(prompt));

            assertFalse(appender.list.isEmpty());
            String logMsg = appender.list.get(0).getFormattedMessage();
            assertTrue(logMsg.contains("openai_compatible"));
            assertTrue(logMsg.contains("gpt-4o-test"));
            assertTrue(logMsg.contains("401"));
            assertFalse(logMsg.contains(secretKey));
        } finally {
            logger.detachAppender(appender);
            server.stop(0);
        }
    }

    @Test
    void stubProviderProducesValidDefinitionForBusinessDescription() {
        AppDefinitionValidator validator = new AppDefinitionValidator();
        TemplateRegistry registry = new TemplateRegistry(validator);
        registry.init();

        StubAiInterviewProvider provider = new StubAiInterviewProvider(registry);
        AiRawResult result = provider.generate(
                new AiGenerationPrompt("I run a math tutoring studio with 30 students", List.of(), null, List.of())
        );

        assertFalse(result.followUpQuestions().isEmpty());
        List<ValidationError> errors = validator.validate(result.definitionJson());
        assertTrue(errors.isEmpty(), "Expected valid definition, got: " + errors);
        assertTrue(result.definitionJson().contains("\"student\""));
    }

    @Test
    void systemPromptIncludesAppDefinitionSchema() {
        assertTrue(AiHttpSupport.SYSTEM_PROMPT.contains("\"partyTypes\""));
        assertTrue(AiHttpSupport.SYSTEM_PROMPT.contains("\"chargeSchedules\""));
        assertTrue(AiHttpSupport.SYSTEM_PROMPT.contains("\"reminderRules\""));
        assertTrue(AiHttpSupport.SYSTEM_PROMPT.contains("SEMANTIC RULES"));
        assertTrue(AiHttpSupport.SYSTEM_PROMPT.contains("app-definition-v1.schema.json"));
    }
}
