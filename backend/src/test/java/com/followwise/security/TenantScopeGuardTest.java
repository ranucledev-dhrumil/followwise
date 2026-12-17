package com.followwise.security;

import org.junit.jupiter.api.Test;

import java.nio.file.Files;
import java.nio.file.Path;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.regex.Matcher;
import java.util.regex.Pattern;
import java.util.stream.Stream;

import static org.junit.jupiter.api.Assertions.assertTrue;

class TenantScopeGuardTest {

    private static final Set<String> TENANT_TABLES = Set.of(
            "apps",
            "app_definition_versions",
            "parties",
            "records",
            "ledger_entries",
            "document_requests",
            "documents",
            "reminder_events",
            "audit_events"
    );

    private static final Map<String, String> ALLOWLIST = Map.of(
            "AppStore.java#app_definition_versions",
            "app_definition_versions has no workspace_id column; all callers verify app ownership via apps(id, workspace_id) first",
            "AppStore.java#countVersions",
            "app_definition_versions has no workspace_id column; scoped by verified app_id",
            "ReminderEngineService.java#apps",
            "Scheduled reminder batch iterates all active apps with reminders_enabled=true across workspaces",
            "DocumentStore.java#documents",
            "Global storage cap across all apps per D-99",
            "PortalInviteStore.java#portal_invites",
            "Public /api/auth/portal-invite and /api/auth/portal-accept redeem unauthenticated single-use SHA-256 token_hash",
            "PortalStore.java#parties",
            "Authenticated /api/portal/** endpoints scope parties strictly by portal_user_id = :uid",
            "PortalStore.java#apps",
            "Authenticated /api/portal/** endpoints join apps on workspace_id and app_id after scoping parties by portal_user_id"
    );

    private static final Pattern TEXT_BLOCK = Pattern.compile("\"\"\"([\\s\\S]*?)\"\"\"");

    @Test
    void everyTenantTableQueryIsScopedOrAllowlisted() throws Exception {
        Path mainJava = Path.of("src", "main", "java");
        List<String> violations = new ArrayList<>();

        try (Stream<Path> walk = Files.walk(mainJava)) {
            List<Path> files = walk
                    .filter(p -> p.toString().endsWith("Store.java") || p.toString().endsWith("Repository.java"))
                    .toList();

            for (Path file : files) {
                String filename = file.getFileName().toString();
                String content = Files.readString(file);
                Matcher m = TEXT_BLOCK.matcher(content);
                while (m.find()) {
                    String sql = m.group(1);
                    String lowerSql = sql.toLowerCase(java.util.Locale.ROOT);
                    if (!(lowerSql.contains("select ") || lowerSql.contains("insert ")
                            || lowerSql.contains("update ") || lowerSql.contains("delete "))) {
                        continue;
                    }
                    for (String table : TENANT_TABLES) {
                        if (!Pattern.compile("\\b" + table + "\\b").matcher(lowerSql).find()) {
                            continue;
                        }
                        if (lowerSql.contains("workspace_id")) {
                            continue;
                        }
                        if (ALLOWLIST.containsKey(filename + "#" + table)) {
                            continue;
                        }
                        violations.add(filename + " references " + table + " without workspace_id: "
                                + sql.replaceAll("\\s+", " ").trim());
                    }
                }
            }
        }

        assertTrue(violations.isEmpty(),
                "Unscoped tenant table queries found: " + String.join(" | ", violations));
    }
}
