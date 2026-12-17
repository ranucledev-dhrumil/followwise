package com.followwise.document;

import com.followwise.AbstractIntegrationTest;
import com.followwise.TestDbHelper;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.test.context.bean.override.mockito.MockitoSpyBean;

import javax.sql.DataSource;
import java.nio.charset.StandardCharsets;
import java.util.List;
import java.util.UUID;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.*;
import static org.mockito.Mockito.*;

class DocumentStorageSweeperTest extends AbstractIntegrationTest {

    @Autowired
    private DataSource dataSource;

    @Autowired
    private JdbcClient jdbc;

    @Autowired
    private DocumentService documentService;

    @Autowired
    private DocumentStorageSweeper sweeper;

    @Autowired
    private StorageCleanupStore storageCleanupStore;

    @MockitoSpyBean
    private DocumentStorage documentStorage;

    @MockitoSpyBean
    private DocumentStore documentStore;

    private UUID userId;
    private UUID wsId;
    private UUID appId;
    private UUID partyId;
    private UUID requestId;

    @BeforeEach
    void setUp() {
        TestDbHelper.cleanDatabase(dataSource);
        reset(documentStorage, documentStore);

        userId = UUID.randomUUID();
        wsId = UUID.randomUUID();
        appId = UUID.randomUUID();
        partyId = UUID.randomUUID();
        requestId = UUID.randomUUID();

        jdbc.sql("INSERT INTO users (id, email, password_hash, email_verified_at) VALUES (:id, 'doc-sweep@example.com', 'hash', NOW())")
                .param("id", userId).update();
        jdbc.sql("INSERT INTO workspaces (id, name) VALUES (:id, 'Sweep WS')")
                .param("id", wsId).update();
        jdbc.sql("INSERT INTO memberships (id, workspace_id, user_id, role) VALUES (:id, :ws, :uid, 'OWNER')")
                .param("id", UUID.randomUUID()).param("ws", wsId).param("uid", userId).update();
        jdbc.sql("INSERT INTO apps (id, workspace_id, name, template_key) VALUES (:id, :ws, 'DocsApp', 'client_docs')")
                .param("id", appId).param("ws", wsId).update();
        jdbc.sql("INSERT INTO parties (id, workspace_id, app_id, party_type, display_name, data, definition_version, created_by, updated_by, created_at, updated_at) VALUES (:id, :ws, :app, 'client', 'Charlie', '{}'::jsonb, 1, :uid, :uid, NOW(), NOW())")
                .param("id", partyId).param("ws", wsId).param("app", appId).param("uid", userId).update();
        jdbc.sql("""
                INSERT INTO document_requests (id, workspace_id, app_id, party_id, checklist_id, item_id, label, status, required, created_by, updated_by, created_at, updated_at)
                VALUES (:id, :ws, :app, :party, 'chk_1', 'item_1', 'ID Card', 'PENDING', true, :uid, :uid, NOW(), NOW())
                """)
                .param("id", requestId).param("ws", wsId).param("app", appId).param("party", partyId).param("uid", userId).update();
    }

    @Test
    void failedUploadEnqueuesOrphanKeyAndSweeperDeletesIt() {
        byte[] pdfBytes = "%PDF-1.4\n1 0 obj\n<<>>\nendobj\ntrailer\n<<>>\n%%EOF\n".getBytes(StandardCharsets.UTF_8);

        doThrow(new RuntimeException("simulated db failure"))
                .when(documentStore)
                .insert(any(), any(), any(), any(), any(), anyInt(), anyString(), anyString(), anyString(), anyLong(), anyString(), any(), any());

        doThrow(new StorageException("simulated delete failure"))
                .doCallRealMethod()
                .when(documentStorage)
                .delete(anyString());

        assertThrows(RuntimeException.class, () ->
                documentService.uploadDocument(wsId, appId, requestId, userId, pdfBytes, "id.pdf")
        );

        List<StorageCleanupStore.PendingCleanupItem> pending = storageCleanupStore.findPending(10);
        assertEquals(1, pending.size());
        String orphanKey = pending.get(0).storageKey();

        sweeper.sweepPendingDeletions();

        assertTrue(storageCleanupStore.findPending(10).isEmpty());
        verify(documentStorage, times(2)).delete(orphanKey);
    }

    @Test
    void purgedVersionStorageFailureIsRetriedBySweeper() {
        byte[] pdf1 = "%PDF-1.4\n%v1\n%%EOF\n".getBytes(StandardCharsets.UTF_8);
        byte[] pdf2 = "%PDF-1.4\n%v2\n%%EOF\n".getBytes(StandardCharsets.UTF_8);

        UploadDocumentResult r1 = documentService.uploadDocument(wsId, appId, requestId, userId, pdf1, "v1.pdf");
        documentService.uploadDocument(wsId, appId, requestId, userId, pdf2, "v2.pdf");

        UUID v1Id = r1.document().id();
        String v1Key = jdbc.sql("SELECT storage_key FROM documents WHERE id = :id")
                .param("id", v1Id)
                .query(String.class)
                .single();

        doThrow(new StorageException("transient error 1"))
                .doThrow(new StorageException("transient error 2"))
                .doCallRealMethod()
                .when(documentStorage)
                .delete(v1Key);

        documentService.purgeDocument(wsId, appId, v1Id, userId);

        List<StorageCleanupStore.PendingCleanupItem> pendingAfterPurge = storageCleanupStore.findPending(10);
        assertEquals(1, pendingAfterPurge.size());
        assertEquals(v1Key, pendingAfterPurge.get(0).storageKey());
        assertEquals(0, pendingAfterPurge.get(0).attempts());

        // First sweep fails -> attempts incremented to 1
        sweeper.sweepPendingDeletions();
        List<StorageCleanupStore.PendingCleanupItem> pendingAfterFail = storageCleanupStore.findPending(10);
        assertEquals(1, pendingAfterFail.size());
        assertEquals(1, pendingAfterFail.get(0).attempts());

        // Second sweep succeeds -> queue is empty
        sweeper.sweepPendingDeletions();
        assertTrue(storageCleanupStore.findPending(10).isEmpty());
        verify(documentStorage, times(3)).delete(v1Key);
    }
}
