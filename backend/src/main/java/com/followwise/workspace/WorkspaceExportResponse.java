package com.followwise.workspace;

import tools.jackson.databind.JsonNode;

import java.time.Instant;
import java.time.LocalDate;
import java.util.List;
import java.util.UUID;

public record WorkspaceExportResponse(
        Instant exportedAt,
        WorkspaceMetadata workspace,
        List<AppExport> apps,
        List<PartyExport> parties,
        List<RecordExport> records,
        List<LedgerEntryExport> ledgerEntries,
        List<DocumentRequestExport> documentRequests,
        List<DocumentExport> documents
) {
    public record WorkspaceMetadata(
            UUID id,
            String name,
            Instant createdAt
    ) {}

    public record AppExport(
            UUID id,
            String name,
            String templateKey,
            int currentVersion,
            boolean remindersEnabled,
            Instant createdAt,
            Instant updatedAt,
            Instant archivedAt
    ) {}

    public record PartyExport(
            UUID id,
            UUID appId,
            String partyType,
            String displayName,
            JsonNode data,
            int definitionVersion,
            int version,
            Instant createdAt,
            Instant updatedAt,
            Instant archivedAt,
            Instant remindersPausedAt
    ) {}

    public record RecordExport(
            UUID id,
            UUID appId,
            String recordType,
            String displayName,
            JsonNode data,
            int definitionVersion,
            int version,
            Instant createdAt,
            Instant updatedAt,
            Instant archivedAt
    ) {}

    public record LedgerEntryExport(
            UUID id,
            UUID appId,
            UUID partyId,
            UUID chargeId,
            String entryType,
            long amountCents,
            String currency,
            String kind,
            String scheduleId,
            String periodKey,
            String label,
            LocalDate dueDate,
            LocalDate paidOn,
            String note,
            UUID reversesEntryId,
            Instant createdAt
    ) {}

    public record DocumentRequestExport(
            UUID id,
            UUID appId,
            UUID partyId,
            String checklistId,
            String itemId,
            String label,
            boolean required,
            Integer expiryDays,
            LocalDate dueDate,
            String status,
            String statusReason,
            UUID currentDocumentId,
            Instant approvedAt,
            LocalDate expiresOn,
            int version,
            Instant createdAt,
            Instant updatedAt,
            Instant cancelledAt
    ) {}

    public record DocumentExport(
            UUID id,
            UUID appId,
            UUID partyId,
            UUID requestId,
            int versionNo,
            String originalFilename,
            String contentType,
            long sizeBytes,
            String sha256,
            Instant uploadedAt,
            Instant purgedAt
    ) {}
}
