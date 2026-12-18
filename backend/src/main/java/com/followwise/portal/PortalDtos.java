package com.followwise.portal;

import com.followwise.document.DocumentVersionResponse;
import com.followwise.ledger.ChargeResponse;
import com.followwise.ledger.LedgerSummaryResponse;

import java.time.Instant;
import java.time.LocalDate;
import java.util.List;
import java.util.UUID;

public final class PortalDtos {

    private PortalDtos() {}

    public record PortalInviteRequest(String email) {}

    public record PortalInviteResponse(UUID inviteId, String emailMasked, Instant expiresAt) {}

    public record PortalStatusResponse(boolean linked, boolean pendingInvite, String invitedEmailMasked) {}

    public record PortalInviteInfoResponse(
            String partyDisplayName,
            String appName,
            String emailMasked,
            boolean existingAccount
    ) {}

    public record PortalAcceptRequest(
            String token,
            String password,
            Boolean termsAccepted
    ) {}

    public record PortalPartyItem(
            UUID partyId,
            UUID workspaceId,
            UUID appId,
            String appName,
            String appIcon,
            String partyType,
            String displayName,
            String currency
    ) {}

    public record PortalDocumentRequestItem(
            UUID requestId,
            String label,
            String status,
            String statusReason,
            LocalDate dueDate,
            LocalDate expiresOn,
            boolean required,
            List<DocumentVersionResponse> versions
    ) {}

    public record PortalFieldItem(
            String id,
            String label,
            String type,
            String value
    ) {}

    public record PortalSummaryResponse(
            PortalPartyItem party,
            String ledgerMode,
            boolean hasChecklists,
            List<PortalFieldItem> profileFields,
            LedgerSummaryResponse ledgerSummary,
            List<ChargeResponse> charges,
            List<PortalDocumentRequestItem> documentRequests
    ) {}
}
