package com.followwise.app;

import com.followwise.AbstractIntegrationTest;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.http.MediaType;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.ObjectMapper;
import tools.jackson.databind.SerializationFeature;
import tools.jackson.databind.json.JsonMapper;
import tools.jackson.databind.node.ObjectNode;

import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.Paths;
import java.util.List;

import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@AutoConfigureMockMvc
@ActiveProfiles({"local", "test"})
class OpenApiExportTest extends AbstractIntegrationTest {

    private static final List<String> REQUIRED_PATHS = List.of(
            "/api/me",
            "/api/templates",
            "/api/templates/{key}",
            "/api/workspaces/{workspaceId}/apps",
            "/api/workspaces/{workspaceId}/apps/{appId}",
            "/api/workspaces/{workspaceId}/apps/{appId}/forms",
            "/api/workspaces/{workspaceId}/apps/{appId}/dashboard"
    );

    @Autowired
    private MockMvc mockMvc;

    static String fetchNormalizedOpenApiJson(MockMvc mockMvc) throws Exception {
        MvcResult result = mockMvc.perform(get("/v3/api-docs").accept(MediaType.APPLICATION_JSON))
                .andExpect(status().isOk())
                .andReturn();
        String raw = result.getResponse().getContentAsString(StandardCharsets.UTF_8);
        ObjectMapper mapper = JsonMapper.builder()
                .enable(SerializationFeature.ORDER_MAP_ENTRIES_BY_KEYS)
                .enable(SerializationFeature.INDENT_OUTPUT)
                .build();
        JsonNode root = mapper.readTree(raw);
        if (root instanceof ObjectNode obj) {
            obj.remove("servers");
        }
        return mapper.writeValueAsString(root).replace("\r\n", "\n") + "\n";
    }

    @Test
    void exportOpenApi() throws Exception {
        String normalized = fetchNormalizedOpenApiJson(mockMvc);
        JsonNode root = JsonMapper.builder().build().readTree(normalized);
        JsonNode paths = root.get("paths");
        for (String required : REQUIRED_PATHS) {
            assertTrue(paths != null && paths.has(required), "Missing OpenAPI path: " + required);
        }

        if ("true".equalsIgnoreCase(System.getProperty("openapi.export"))) {
            Path target = Paths.get("../docs/api/openapi.json").normalize();
            Files.createDirectories(target.getParent());
            Files.writeString(target, normalized, StandardCharsets.UTF_8);
        }
    }
}
