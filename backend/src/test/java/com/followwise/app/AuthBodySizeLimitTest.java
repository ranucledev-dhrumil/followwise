package com.followwise.app;

import com.followwise.AbstractIntegrationTest;
import jakarta.servlet.FilterChain;
import jakarta.servlet.ReadListener;
import jakarta.servlet.ServletInputStream;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.http.MediaType;
import org.springframework.mock.web.MockHttpServletRequest;
import org.springframework.mock.web.MockHttpServletResponse;
import org.springframework.test.web.servlet.MockMvc;

import java.io.ByteArrayInputStream;
import java.nio.charset.StandardCharsets;
import java.util.List;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@AutoConfigureMockMvc
class AuthBodySizeLimitTest extends AbstractIntegrationTest {

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private BodySizeFilter bodySizeFilter;

    @Test
    void oversizedAuthBodyReturns413() throws Exception {
        byte[] oversized = ("{\"pad\":\"" + "a".repeat(4100) + "\"}").getBytes(StandardCharsets.UTF_8);
        assertTrue(oversized.length > BodySizeFilter.AUTH_MAX_SIZE);

        List<String> authEndpoints = List.of(
                "/api/auth/login",
                "/api/auth/register",
                "/api/auth/refresh",
                "/api/auth/forgot-password",
                "/api/auth/reset-password",
                "/api/auth/verify-email"
        );

        // 1. Content-Length > 4096 on every /api/auth/* endpoint returns 413
        for (String endpoint : authEndpoints) {
            mockMvc.perform(post(endpoint)
                            .contentType(MediaType.APPLICATION_JSON)
                            .content(oversized))
                    .andExpect(status().isPayloadTooLarge());
        }

        // 2. Chunked / unknown Content-Length (-1) > 4096 is also rejected with 413 by CountingServletInputStream
        for (String endpoint : authEndpoints) {
            MockHttpServletRequest req = new MockHttpServletRequest("POST", endpoint);
            req.setContentType(MediaType.APPLICATION_JSON_VALUE);
            // Leave contentLength unset (-1) to simulate Transfer-Encoding: chunked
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
            MockHttpServletResponse resp = new MockHttpServletResponse();
            FilterChain chain = (r, s) -> {
                byte[] buf = new byte[512];
                var in = r.getInputStream();
                while (in.read(buf) != -1) {
                    // drain stream
                }
            };

            bodySizeFilter.doFilter(chunkedReq, resp, chain);
            assertEquals(413, resp.getStatus(), "Expected 413 for chunked body on " + endpoint);
        }
    }
}
