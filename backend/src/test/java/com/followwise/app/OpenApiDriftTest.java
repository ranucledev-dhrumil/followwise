package com.followwise.app;

import com.followwise.AbstractIntegrationTest;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;

import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.Paths;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.assertTrue;

@AutoConfigureMockMvc
@ActiveProfiles({"local", "test"})
class OpenApiDriftTest extends AbstractIntegrationTest {

    static final String REGEN_COMMAND =
            "cd backend && mvn test -Dtest=OpenApiExportTest -Dopenapi.export=true";

    @Autowired
    private MockMvc mockMvc;

    static String checkDrift(String committed, String fresh) {
        String normCommitted = committed.replace("\r\n", "\n");
        String normFresh = fresh.replace("\r\n", "\n");
        if (normCommitted.equals(normFresh)) {
            return null;
        }
        return "OpenAPI document is out of date. Run: " + REGEN_COMMAND + " and commit docs/api/openapi.json";
    }

    @Test
    void committedOpenApiMatchesGenerated() throws Exception {
        Path committedPath = Paths.get("../docs/api/openapi.json").normalize();
        assertTrue(Files.exists(committedPath), "Committed OpenAPI file not found at " + committedPath);
        String committed = Files.readString(committedPath, StandardCharsets.UTF_8);
        String fresh = OpenApiExportTest.fetchNormalizedOpenApiJson(mockMvc);
        String diffMessage = checkDrift(committed, fresh);
        assertNull(diffMessage, diffMessage);
    }

    @Test
    void checkDriftPassesForEqualPairAndFailsForModifiedCopy() throws Exception {
        String sample = "{\"openapi\":\"3.1.0\"}\n";
        assertNull(checkDrift(sample, sample));

        Path tempCopy = Files.createTempFile("openapi-drift-", ".json");
        try {
            Files.writeString(tempCopy, "{\"openapi\":\"3.1.0\",\"modified\":true}\n", StandardCharsets.UTF_8);
            String modified = Files.readString(tempCopy, StandardCharsets.UTF_8);
            String message = checkDrift(modified, sample);
            assertNotNull(message);
            assertTrue(message.contains(REGEN_COMMAND), "Expected regen command in: " + message);
            assertEquals(
                    "OpenAPI document is out of date. Run: " + REGEN_COMMAND + " and commit docs/api/openapi.json",
                    message
            );
        } finally {
            Files.deleteIfExists(tempCopy);
        }
    }
}
