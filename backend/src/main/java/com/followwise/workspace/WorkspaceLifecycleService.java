package com.followwise.workspace;

import com.followwise.document.DocumentStorage;
import com.followwise.document.DocumentStorageSweeper;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.transaction.support.TransactionTemplate;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.json.JsonMapper;

import java.sql.Date;
import java.sql.ResultSet;
import java.sql.SQLException;
import java.sql.Timestamp;
import java.time.Clock;
import java.time.Instant;
import java.time.LocalDate;
import java.util.List;
import java.util.UUID;

@Service
public class WorkspaceLifecycleService {

    private static final Logger log = LoggerFactory.getLogger(WorkspaceLifecycleService.class);

    private final AccessService accessService;
    private final JdbcClient jdbcClient;
    private final DocumentStorage documentStorage;
    private final DocumentStorageSweeper documentStorageSweeper;
    private final TransactionTemplate transactionTemplate;
    private final Clock clock;
    private final JsonMapper jsonMapper;

    public WorkspaceLifecycleService(
            AccessService accessService,
            JdbcClient jdbcClient,
            DocumentStorage documentStorage,
            DocumentStorageSweeper documentStorageSweeper,
            TransactionTemplate transactionTemplate,
            Clock clock
    ) {
        this.accessService = accessService;
        this.jdbcClient = jdbcClient;
        this.documentStorage = documentStorage;
        this.documentStorageSweeper = documentStorageSweeper;
        this.transactionTemplate = transactionTemplate;
        this.clock = clock;
        this.jsonMapper = JsonMapper.builder().build();
    }

    @Transactional(readOnly = true)
    public WorkspaceExportResponse exportWorkspace(UUID workspaceId, UUID userId) {
        accessService.requirePermission(workspaceId, userId, Permission.MANAGE_APPS);

        WorkspaceExportResponse.WorkspaceMetadata workspace = jdbcClient.sql("""
                        SELECT id, name, created_at
                        FROM workspaces
                        WHERE id = :wid
                        """)
                .param("wid", workspaceId)
                .query((rs, rowNum) -> new WorkspaceExportResponse.WorkspaceMetadata(
                        rs.getObject("id", UUID.class),
                        rs.getString("name"),
                        getInstant(rs, "created_at")
                ))
                .optional()
                .orElseThrow(() -> new WorkspaceNotFoundException("Workspace not found"));

        List<WorkspaceExportResponse.AppExport> apps = jdbcClient.sql("""
                        SELECT id, name, template_key, current_version, reminders_enabled, created_at, updated_at, archived_at
                        FROM apps
                        WHERE workspace_id = :wid
                        ORDER BY created_at ASC, id ASC
                        """)
                .param("wid", workspaceId)
                .query((rs, rowNum) -> new WorkspaceExportResponse.AppExport(
                        rs.getObject("id", UUID.class),
                        rs.getString("name"),
                        rs.getString("template_key"),
                        rs.getInt("current_version"),
                        rs.getBoolean("reminders_enabled"),
                        getInstant(rs, "created_at"),
                        getInstant(rs, "updated_at"),
                        getInstant(rs, "archived_at")
                ))
                .list();

        List<WorkspaceExportResponse.PartyExport> parties = jdbcClient.sql("""
                        SELECT id, app_id, party_type, display_name, data::text AS data_json,
                               definition_version, version, created_at, updated_at, archived_at, reminders_paused_at
                        FROM parties
                        WHERE workspace_id = :wid
                        ORDER BY created_at ASC, id ASC
                        """)
                .param("wid", workspaceId)
                .query((rs, rowNum) -> new WorkspaceExportResponse.PartyExport(
                        rs.getObject("id", UUID.class),
                        rs.getObject("app_id", UUID.class),
                        rs.getString("party_type"),
                        rs.getString("display_name"),
                        parseJson(rs.getString("data_json")),
                        rs.getInt("definition_version"),
                        rs.getInt("version"),
                        getInstant(rs, "created_at"),
                        getInstant(rs, "updated_at"),
                        getInstant(rs, "archived_at"),
                        getInstant(rs, "reminders_paused_at")
                ))
                .list();

        List<WorkspaceExportResponse.RecordExport> records = jdbcClient.sql("""
                        SELECT id, app_id, record_type, display_name, data::text AS data_json,
                               definition_version, version, created_at, updated_at, archived_at
                        FROM records
                        WHERE workspace_id = :wid
                        ORDER BY created_at ASC, id ASC
                        """)
                .param("wid", workspaceId)
                .query((rs, rowNum) -> new WorkspaceExportResponse.RecordExport(
                        rs.getObject("id", UUID.class),
                        rs.getObject("app_id", UUID.class),
                        rs.getString("record_type"),
                        rs.getString("display_name"),
                        parseJson(rs.getString("data_json")),
                        rs.getInt("definition_version"),
                        rs.getInt("version"),
                        getInstant(rs, "created_at"),
                        getInstant(rs, "updated_at"),
                        getInstant(rs, "archived_at")
                ))
                .list();

        List<WorkspaceExportResponse.LedgerEntryExport> ledgerEntries = jdbcClient.sql("""
                        SELECT id, app_id, party_id, charge_id, entry_type, amount_cents, currency,
                               kind, schedule_id, period_key, label, due_date, paid_on, note,
                               reverses_entry_id, created_at
                        FROM ledger_entries
                        WHERE workspace_id = :wid
                        ORDER BY created_at ASC, id ASC
                        """)
                .param("wid", workspaceId)
                .query((rs, rowNum) -> new WorkspaceExportResponse.LedgerEntryExport(
                        rs.getObject("id", UUID.class),
                        rs.getObject("app_id", UUID.class),
                        rs.getObject("party_id", UUID.class),
                        rs.getObject("charge_id", UUID.class),
                        rs.getString("entry_type"),
                        rs.getLong("amount_cents"),
                        rs.getString("currency"),
                        rs.getString("kind"),
                        rs.getString("schedule_id"),
                        rs.getString("period_key"),
                        rs.getString("label"),
                        getLocalDate(rs, "due_date"),
                        getLocalDate(rs, "paid_on"),
                        rs.getString("note"),
                        rs.getObject("reverses_entry_id", UUID.class),
                        getInstant(rs, "created_at")
                ))
                .list();

        List<WorkspaceExportResponse.DocumentRequestExport> documentRequests = jdbcClient.sql("""
                        SELECT id, app_id, party_id, checklist_id, item_id, label, required,
                               expiry_days, due_date, status, status_reason, current_document_id,
                               approved_at, expires_on, version, created_at, updated_at, cancelled_at
                        FROM document_requests
                        WHERE workspace_id = :wid
                        ORDER BY created_at ASC, id ASC
                        """)
                .param("wid", workspaceId)
                .query((rs, rowNum) -> new WorkspaceExportResponse.DocumentRequestExport(
                        rs.getObject("id", UUID.class),
                        rs.getObject("app_id", UUID.class),
                        rs.getObject("party_id", UUID.class),
                        rs.getString("checklist_id"),
                        rs.getString("item_id"),
                        rs.getString("label"),
                        rs.getBoolean("required"),
                        (Integer) rs.getObject("expiry_days"),
                        getLocalDate(rs, "due_date"),
                        rs.getString("status"),
                        rs.getString("status_reason"),
                        rs.getObject("current_document_id", UUID.class),
                        getInstant(rs, "approved_at"),
                        getLocalDate(rs, "expires_on"),
                        rs.getInt("version"),
                        getInstant(rs, "created_at"),
                        getInstant(rs, "updated_at"),
                        getInstant(rs, "cancelled_at")
                ))
                .list();

        List<WorkspaceExportResponse.DocumentExport> documents = jdbcClient.sql("""
                        SELECT id, app_id, party_id, request_id, version_no,
                               original_filename, content_type, size_bytes, sha256,
                               uploaded_at, purged_at
                        FROM documents
                        WHERE workspace_id = :wid
                        ORDER BY uploaded_at ASC, id ASC
                        """)
                .param("wid", workspaceId)
                .query((rs, rowNum) -> new WorkspaceExportResponse.DocumentExport(
                        rs.getObject("id", UUID.class),
                        rs.getObject("app_id", UUID.class),
                        rs.getObject("party_id", UUID.class),
                        rs.getObject("request_id", UUID.class),
                        rs.getInt("version_no"),
                        rs.getString("original_filename"),
                        rs.getString("content_type"),
                        rs.getLong("size_bytes"),
                        rs.getString("sha256"),
                        getInstant(rs, "uploaded_at"),
                        getInstant(rs, "purged_at")
                ))
                .list();

        return new WorkspaceExportResponse(
                clock.instant(),
                workspace,
                apps,
                parties,
                records,
                ledgerEntries,
                documentRequests,
                documents
        );
    }

    public void deleteWorkspace(UUID workspaceId, UUID userId) {
        accessService.requirePermission(workspaceId, userId, Permission.MANAGE_APPS);

        List<String> storageKeys = transactionTemplate.execute(status -> deleteWorkspaceRowsInTx(workspaceId));
        if (storageKeys == null || storageKeys.isEmpty()) {
            return;
        }

        int deleted = 0;
        int failed = 0;
        for (String key : storageKeys) {
            try {
                documentStorage.delete(key);
                deleted++;
            } catch (Exception e) {
                documentStorageSweeper.enqueue(key);
                failed++;
            }
        }
        log.info("Deleted workspace {} storage objects (deleted={}, failed={})", workspaceId, deleted, failed);
    }

    private List<String> deleteWorkspaceRowsInTx(UUID workspaceId) {
        List<String> storageKeys = jdbcClient.sql("""
                        SELECT storage_key
                        FROM documents
                        WHERE workspace_id = :wid AND storage_key IS NOT NULL
                        """)
                .param("wid", workspaceId)
                .query(String.class)
                .list();

        jdbcClient.sql("SET LOCAL app.workspace_deletion = 'on'").update();

        jdbcClient.sql("DELETE FROM audit_events WHERE workspace_id = :wid").param("wid", workspaceId).update();
        jdbcClient.sql("DELETE FROM reminder_events WHERE workspace_id = :wid").param("wid", workspaceId).update();
        jdbcClient.sql("UPDATE document_requests SET current_document_id = NULL WHERE workspace_id = :wid")
                .param("wid", workspaceId)
                .update();
        jdbcClient.sql("DELETE FROM documents WHERE workspace_id = :wid").param("wid", workspaceId).update();
        jdbcClient.sql("DELETE FROM document_requests WHERE workspace_id = :wid").param("wid", workspaceId).update();
        jdbcClient.sql("DELETE FROM ledger_entries WHERE workspace_id = :wid AND entry_type = 'REVERSAL'")
                .param("wid", workspaceId)
                .update();
        jdbcClient.sql("DELETE FROM ledger_entries WHERE workspace_id = :wid AND entry_type = 'PAYMENT'")
                .param("wid", workspaceId)
                .update();
        jdbcClient.sql("DELETE FROM ledger_entries WHERE workspace_id = :wid AND entry_type = 'CHARGE'")
                .param("wid", workspaceId)
                .update();
        jdbcClient.sql("DELETE FROM portal_invites WHERE workspace_id = :wid").param("wid", workspaceId).update();
        jdbcClient.sql("DELETE FROM parties WHERE workspace_id = :wid").param("wid", workspaceId).update();
        jdbcClient.sql("DELETE FROM records WHERE workspace_id = :wid").param("wid", workspaceId).update();
        jdbcClient.sql("DELETE FROM app_definition_versions WHERE app_id IN (SELECT id FROM apps WHERE workspace_id = :wid)")
                .param("wid", workspaceId)
                .update();
        jdbcClient.sql("DELETE FROM apps WHERE workspace_id = :wid").param("wid", workspaceId).update();
        jdbcClient.sql("DELETE FROM billing_events WHERE workspace_id = :wid").param("wid", workspaceId).update();
        jdbcClient.sql("DELETE FROM memberships WHERE workspace_id = :wid").param("wid", workspaceId).update();
        int deletedWs = jdbcClient.sql("DELETE FROM workspaces WHERE id = :wid").param("wid", workspaceId).update();
        if (deletedWs == 0) {
            throw new WorkspaceNotFoundException("Workspace not found");
        }
        return storageKeys;
    }

    private JsonNode parseJson(String raw) {
        if (raw == null) {
            return null;
        }
        try {
            return jsonMapper.readTree(raw);
        } catch (Exception e) {
            throw new IllegalStateException("Failed to parse JSON column", e);
        }
    }

    private static Instant getInstant(ResultSet rs, String col) throws SQLException {
        Timestamp ts = rs.getTimestamp(col);
        return ts != null ? ts.toInstant() : null;
    }

    private static LocalDate getLocalDate(ResultSet rs, String col) throws SQLException {
        Date d = rs.getDate(col);
        return d != null ? d.toLocalDate() : null;
    }
}
