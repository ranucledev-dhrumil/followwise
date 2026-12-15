package com.followwise.app;

import com.followwise.AbstractIntegrationTest;
import jakarta.servlet.FilterChain;
import jakarta.servlet.ReadListener;
import jakarta.servlet.ServletInputStream;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Qualifier;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.http.MediaType;
import org.springframework.mock.web.MockHttpServletRequest;
import org.springframework.mock.web.MockHttpServletResponse;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.web.bind.annotation.RequestMethod;
import org.springframework.web.servlet.mvc.method.RequestMappingInfo;
import org.springframework.web.servlet.mvc.method.annotation.RequestMappingHandlerMapping;

import java.io.ByteArrayInputStream;
import java.nio.charset.StandardCharsets;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;

import static org.junit.jupiter.api.Assertions.*;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@AutoConfigureMockMvc
class RequestSizeGuardTest extends AbstractIntegrationTest {

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private BodySizeFilter bodySizeFilter;

    @Autowired
    @Qualifier("requestMappingHandlerMapping")
    private RequestMappingHandlerMapping handlerMapping;

    @Test
    void everyWriteEndpointHasABodyLimit() throws Exception {
        Set<RequestMethod> writeMethods = Set.of(
                RequestMethod.POST, RequestMethod.PUT, RequestMethod.PATCH, RequestMethod.DELETE
        );

        // Largest body that exceeds even maxDocumentBytes (4 MiB) + 1 KiB
        byte[] huge = new byte[4 * 1024 * 1024 + 1024];
        List<String> failures = new ArrayList<>();

        for (Map.Entry<RequestMappingInfo, ?> entry : handlerMapping.getHandlerMethods().entrySet()) {
            RequestMappingInfo info = entry.getKey();
            Set<RequestMethod> methods = info.getMethodsCondition().getMethods();
            Set<String> patterns = info.getPatternValues();
            for (RequestMethod method : methods) {
                if (!writeMethods.contains(method)) {
                    continue;
                }
                for (String pattern : patterns) {
                    String resolved = resolvePath(pattern);
                    MockHttpServletRequest req = new MockHttpServletRequest(method.name(), resolved);
                    req.setContentType(MediaType.APPLICATION_JSON_VALUE);
                    req.setContent(huge);
                    MockHttpServletResponse res = new MockHttpServletResponse();
                    FilterChain passThrough = (r, s) -> {};
                    bodySizeFilter.doFilter(req, res, passThrough);
                    if (res.getStatus() != 413) {
                        failures.add(method.name() + " " + pattern + " -> status " + res.getStatus());
                    }
                }
            }
        }

        assertTrue(failures.isEmpty(),
                "Write endpoints missing 413 body size limit: " + String.join("; ", failures));
    }

    @Test
    void authEndpointsReturn413ForOversizedAndChunkedBodies() throws Exception {
        byte[] oversized = ("{\"pad\":\"" + "a".repeat(4100) + "\"}").getBytes(StandardCharsets.UTF_8);
        assertTrue(oversized.length > BodySizeFilter.AUTH_MAX_SIZE);

        List<String> authEndpoints = List.of(
                "/api/auth/login",
                "/api/auth/register",
                "/api/auth/refresh",
                "/api/auth/logout",
                "/api/auth/forgot-password",
                "/api/auth/reset-password",
                "/api/auth/verify-email"
        );

        for (String endpoint : authEndpoints) {
            mockMvc.perform(post(endpoint)
                            .contentType(MediaType.APPLICATION_JSON)
                            .content(oversized))
                    .andExpect(status().isPayloadTooLarge());

            ByteArrayInputStream bais = new ByteArrayInputStream(oversized);
            MockHttpServletRequest chunkedReq = new MockHttpServletRequest("POST", endpoint) {
                @Override
                public int getContentLength() {
                    return -1;
                }

                @Override
                public long getContentLengthLong() {
                    return -1L;
                }

                @Override
                public ServletInputStream getInputStream() {
                    return new ServletInputStream() {
                        @Override
                        public boolean isFinished() {
                            return bais.available() == 0;
                        }

                        @Override
                        public boolean isReady() {
                            return true;
                        }

                        @Override
                        public void setReadListener(ReadListener readListener) {
                        }

                        @Override
                        public int read() {
                            return bais.read();
                        }
                    };
                }
            };
            chunkedReq.setContentType(MediaType.APPLICATION_JSON_VALUE);
            MockHttpServletResponse chunkedRes = new MockHttpServletResponse();
            FilterChain drainStream = (req, res) -> {
                byte[] buf = new byte[512];
                var in = req.getInputStream();
                while (in.read(buf) != -1) {
                    // drain stream to trigger CountingServletInputStream limit
                }
            };
            bodySizeFilter.doFilter(chunkedReq, chunkedRes, drainStream);
            assertEquals(413, chunkedRes.getStatus(), "Expected 413 for chunked " + endpoint);
        }
    }

    private static String resolvePath(String pattern) {
        return pattern.replaceAll("\\{[^/]+}", UUID.randomUUID().toString());
    }
}
