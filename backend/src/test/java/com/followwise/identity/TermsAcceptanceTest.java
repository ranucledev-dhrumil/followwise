package com.followwise.identity;

import com.followwise.AbstractIntegrationTest;
import com.followwise.TestDbHelper;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.test.web.servlet.MockMvc;

import javax.sql.DataSource;
import java.util.List;

import static org.junit.jupiter.api.Assertions.*;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@AutoConfigureMockMvc
class TermsAcceptanceTest extends AbstractIntegrationTest {

    @Autowired private MockMvc mockMvc;
    @Autowired private JdbcClient jdbcClient;
    @Autowired private DataSource dataSource;

    @BeforeEach
    void setUp() {
        TestDbHelper.cleanDatabase(dataSource);
    }

    @Test
    void registrationStoresTermsVersionAndTime() throws Exception {
        mockMvc.perform(post("/api/auth/register")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"email\":\"terms@example.com\",\"password\":\"Str0ngPass!123\",\"workspaceName\":\"Terms WS\",\"termsAccepted\":true}"))
                .andExpect(status().isCreated());

        List<String> cols = jdbcClient.sql("""
                        SELECT column_name
                        FROM information_schema.columns
                        WHERE table_schema = 'public'
                          AND table_name = 'users'
                          AND column_name IN ('terms_version', 'terms_accepted_at')
                        """)
                .query(String.class)
                .list();

        assertTrue(cols.contains("terms_version"), "users.terms_version column must exist");
        assertTrue(cols.contains("terms_accepted_at"), "users.terms_accepted_at column must exist");

        var row = jdbcClient.sql("""
                        SELECT terms_version, terms_accepted_at
                        FROM users
                        WHERE email = 'terms@example.com'
                        """)
                .query((rs, rowNum) -> new Object[]{
                        rs.getString("terms_version"),
                        rs.getTimestamp("terms_accepted_at")
                })
                .single();

        assertNotNull(row[0], "terms_version must be stored on registration");
        assertNotNull(row[1], "terms_accepted_at must be stored on registration");
    }
}
