package com.followwise.security;

import com.followwise.AbstractIntegrationTest;
import org.flywaydb.core.Flyway;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.testcontainers.postgresql.PostgreSQLContainer;

import java.sql.Connection;
import java.sql.DriverManager;
import java.sql.ResultSet;
import java.sql.SQLException;
import java.sql.Statement;
import java.util.ArrayList;
import java.util.List;
import java.util.UUID;

import static org.junit.jupiter.api.Assertions.*;

class RlsLockdownTest extends AbstractIntegrationTest {

    @Autowired
    private JdbcClient jdbcClient;

    @Test
    void rlsEnabledOnAllPublicTables() {
        record TableRls(String name, boolean rlsEnabled) {}

        List<TableRls> tables = jdbcClient.sql("""
                        SELECT c.relname AS name, c.relrowsecurity AS rls_enabled
                        FROM pg_class c
                        JOIN pg_namespace n ON n.oid = c.relnamespace
                        WHERE n.nspname = 'public' AND c.relkind = 'r' AND c.relname <> 'flyway_schema_history'
                        ORDER BY c.relname
                        """)
                .query((rs, rowNum) -> new TableRls(
                        rs.getString("name"),
                        rs.getBoolean("rls_enabled")
                ))
                .list();

        assertTrue(tables.size() >= 14,
                "Expected at least 14 application tables in public schema, found " + tables.size());

        List<String> withoutRls = tables.stream()
                .filter(t -> !t.rlsEnabled())
                .map(TableRls::name)
                .toList();

        assertTrue(withoutRls.isEmpty(),
                "Tables in public schema missing ROW LEVEL SECURITY: " + String.join(", ", withoutRls));
    }

    @Test
    void anonAndAuthenticatedCannotSelectAnyPublicTable() throws Exception {
        try (PostgreSQLContainer container = new PostgreSQLContainer("postgres:16")) {
            container.start();

            try (Connection conn = DriverManager.getConnection(
                    container.getJdbcUrl(), container.getUsername(), container.getPassword());
                 Statement stmt = conn.createStatement()) {

                // Simulate Supabase roles and default privileges BEFORE V1..V12 run
                stmt.execute("CREATE ROLE anon NOLOGIN");
                stmt.execute("CREATE ROLE authenticated NOLOGIN");
                stmt.execute("GRANT USAGE ON SCHEMA public TO anon, authenticated");
                stmt.execute("ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT ALL ON TABLES TO anon, authenticated");
                stmt.execute("ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT ALL ON SEQUENCES TO anon, authenticated");

                // Migrate only up to V12 first and prove anon CAN read users
                Flyway.configure()
                        .dataSource(container.getJdbcUrl(), container.getUsername(), container.getPassword())
                        .locations("classpath:db/migration")
                        .target("12")
                        .load()
                        .migrate();

                stmt.execute("SET ROLE anon");
                try (ResultSet rs = stmt.executeQuery("SELECT count(*) FROM public.users")) {
                    assertTrue(rs.next());
                } finally {
                    stmt.execute("RESET ROLE");
                }

                // Now apply V13
                Flyway.configure()
                        .dataSource(container.getJdbcUrl(), container.getUsername(), container.getPassword())
                        .locations("classpath:db/migration")
                        .load()
                        .migrate();

                // Create a new table after V13 to verify default privileges also block anon/authenticated
                stmt.execute("CREATE TABLE public.future_table_check (id INT PRIMARY KEY)");

                List<String> publicTables = new ArrayList<>();
                try (ResultSet rs = stmt.executeQuery(
                        "SELECT tablename FROM pg_tables WHERE schemaname = 'public' ORDER BY tablename")) {
                    while (rs.next()) {
                        publicTables.add(rs.getString("tablename"));
                    }
                }
                assertTrue(publicTables.size() >= 16);

                for (String role : List.of("anon", "authenticated")) {
                    for (String table : publicTables) {
                        stmt.execute("SET ROLE " + role);
                        try {
                            SQLException ex = assertThrows(SQLException.class,
                                    () -> stmt.executeQuery("SELECT * FROM public.\"" + table + "\" LIMIT 1"),
                                    role + " should not be able to SELECT from public." + table);
                            assertNotNull(ex.getMessage());
                        } finally {
                            stmt.execute("RESET ROLE");
                        }
                    }
                }
            }
        }
    }

    @Test
    void ownerRoleStillReadsAndWritesAfterRls() throws Exception {
        try (PostgreSQLContainer container = new PostgreSQLContainer("postgres:16")) {
            container.start();

            try (Connection superConn = DriverManager.getConnection(
                    container.getJdbcUrl(), container.getUsername(), container.getPassword());
                 Statement superStmt = superConn.createStatement()) {

                superStmt.execute("CREATE ROLE anon NOLOGIN");
                superStmt.execute("CREATE ROLE authenticated NOLOGIN");
                superStmt.execute("CREATE ROLE app_owner LOGIN PASSWORD 'app_owner_pw' NOSUPERUSER NOCREATEDB NOCREATEROLE");
                superStmt.execute("GRANT CREATE, USAGE ON SCHEMA public TO app_owner");
                superStmt.execute("GRANT USAGE ON SCHEMA public TO anon, authenticated");
            }

            // Run Flyway V1..V13 as non-superuser app_owner so app_owner owns all tables
            Flyway.configure()
                    .dataSource(container.getJdbcUrl(), "app_owner", "app_owner_pw")
                    .locations("classpath:db/migration")
                    .load()
                    .migrate();

            try (Connection ownerConn = DriverManager.getConnection(
                    container.getJdbcUrl(), "app_owner", "app_owner_pw");
                 Statement ownerStmt = ownerConn.createStatement()) {

                UUID userId = UUID.randomUUID();
                UUID wsId = UUID.randomUUID();

                ownerStmt.execute(
                        "INSERT INTO public.users (id, email, password_hash) VALUES ('" +
                                userId + "', 'owner-rls@example.com', 'hash')");
                ownerStmt.execute(
                        "INSERT INTO public.workspaces (id, name) VALUES ('" +
                                wsId + "', 'Owner RLS Workspace')");

                try (ResultSet rs = ownerStmt.executeQuery(
                        "SELECT email FROM public.users WHERE id = '" + userId + "'")) {
                    assertTrue(rs.next());
                    assertEquals("owner-rls@example.com", rs.getString("email"));
                }
                try (ResultSet rs = ownerStmt.executeQuery(
                        "SELECT name FROM public.workspaces WHERE id = '" + wsId + "'")) {
                    assertTrue(rs.next());
                    assertEquals("Owner RLS Workspace", rs.getString("name"));
                }
            }

            // Verify anon and authenticated still fail
            try (Connection superConn = DriverManager.getConnection(
                    container.getJdbcUrl(), container.getUsername(), container.getPassword());
                 Statement superStmt = superConn.createStatement()) {
                for (String role : List.of("anon", "authenticated")) {
                    superStmt.execute("SET ROLE " + role);
                    try {
                        assertThrows(SQLException.class,
                                () -> superStmt.executeQuery("SELECT * FROM public.users LIMIT 1"),
                                role + " must fail to SELECT from public.users");
                    } finally {
                        superStmt.execute("RESET ROLE");
                    }
                }
            }
        }
    }
}
