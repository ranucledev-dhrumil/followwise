package com.followwise.portal;

import com.followwise.app.AppDefinitionVersionRecord;
import com.followwise.app.AppRecord;
import com.followwise.app.AppStore;
import com.followwise.app.FormsService;
import com.followwise.audit.AuditEventStore;
import com.followwise.document.DocumentDownload;
import com.followwise.document.DocumentRequestRecord;
import com.followwise.document.DocumentRequestStore;
import com.followwise.document.DocumentService;
import com.followwise.document.DocumentStore;
import com.followwise.document.DocumentVersionResponse;
import com.followwise.document.UploadDocumentResult;
import com.followwise.identity.AuthRateLimiter;
import com.followwise.identity.AuthResult;
import com.followwise.identity.PasswordService;
import com.followwise.identity.RefreshToken;
import com.followwise.identity.RefreshTokenRepository;
import com.followwise.identity.User;
import com.followwise.identity.UserRepository;
import com.followwise.ledger.ChargeResponse;
import com.followwise.ledger.LedgerEntry;
import com.followwise.ledger.LedgerStore;
import com.followwise.ledger.LedgerSummaryResponse;
import com.followwise.outbox.EmailOutbox;
import com.followwise.outbox.OutboxRepository;
import com.followwise.party.PartyRecord;
import com.followwise.party.PartyStore;
import com.followwise.party.RecordRow;
import com.followwise.party.RecordStore;
import com.followwise.security.JwtProperties;
import com.followwise.security.TokenService;
import com.followwise.workspace.AccessService;
import com.followwise.workspace.Membership;
import com.followwise.workspace.MembershipRepository;
import com.followwise.workspace.Permission;
import com.followwise.workspace.Role;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.json.JsonMapper;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.SecureRandom;
import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneId;
import java.time.temporal.ChronoUnit;
import java.util.ArrayList;
import java.util.Base64;
import java.util.HexFormat;
import java.util.List;
import java.util.Locale;
import java.util.Optional;
import java.util.UUID;

@Service
public class PortalService {

    public static final String ACTION_PORTAL_INVITED = "PORTAL_INVITED";
    public static final String ACTION_PORTAL_REVOKED = "PORTAL_REVOKED";

    private static final SecureRandom SECURE_RANDOM = new SecureRandom();

    private final AccessService accessService;
    private final AppStore appStore;
    private final PartyStore partyStore;
    private final RecordStore recordStore;
    private final PortalInviteStore portalInviteStore;
    private final PortalStore portalStore;
    private final AuditEventStore auditEventStore;
    private final OutboxRepository outboxRepository;
    private final UserRepository userRepository;
    private final MembershipRepository membershipRepository;
    private final RefreshTokenRepository refreshTokenRepository;
    private final PasswordService passwordService;
    private final TokenService tokenService;
    private final JwtProperties jwtProperties;
    private final AuthRateLimiter authRateLimiter;
    private final LedgerStore ledgerStore;
    private final DocumentRequestStore documentRequestStore;
    private final DocumentStore documentStore;
    private final DocumentService documentService;
    private final Clock clock;
    private final JsonMapper jsonMapper;

    @Value("${app.base-url:}")
    private String appBaseUrl;

    public PortalService(
            AccessService accessService,
            AppStore appStore,
            PartyStore partyStore,
            RecordStore recordStore,
            PortalInviteStore portalInviteStore,
            PortalStore portalStore,
            AuditEventStore auditEventStore,
            OutboxRepository outboxRepository,
            UserRepository userRepository,
            MembershipRepository membershipRepository,
            RefreshTokenRepository refreshTokenRepository,
            PasswordService passwordService,
            TokenService tokenService,
            JwtProperties jwtProperties,
            AuthRateLimiter authRateLimiter,
            LedgerStore ledgerStore,
            DocumentRequestStore documentRequestStore,
            DocumentStore documentStore,
            DocumentService documentService,
            Clock clock
    ) {
        this.accessService = accessService;
        this.appStore = appStore;
        this.partyStore = partyStore;
        this.recordStore = recordStore;
        this.portalInviteStore = portalInviteStore;
        this.portalStore = portalStore;
        this.auditEventStore = auditEventStore;
        this.outboxRepository = outboxRepository;
        this.userRepository = userRepository;
        this.membershipRepository = membershipRepository;
        this.refreshTokenRepository = refreshTokenRepository;
        this.passwordService = passwordService;
        this.tokenService = tokenService;
        this.jwtProperties = jwtProperties;
        this.authRateLimiter = authRateLimiter;
        this.ledgerStore = ledgerStore;
        this.documentRequestStore = documentRequestStore;
        this.documentStore = documentStore;
        this.documentService = documentService;
        this.clock = clock;
        this.jsonMapper = JsonMapper.builder().build();
    }

    @Transactional
    public PortalDtos.PortalInviteResponse invitePortal(
            UUID workspaceId, UUID appId, UUID partyId, UUID userId, String emailOverride
    ) {
        accessService.requirePermission(workspaceId, userId, Permission.MANAGE_APPS);

        AppRecord app = appStore.findAppByIdAndWorkspaceId(appId, workspaceId)
                .orElseThrow(() -> new PortalNotFoundException("App not found"));
        if (app.isArchived()) {
            throw new PortalConflictException("app_archived", "App is archived");
        }

        PartyRecord party = partyStore.findById(workspaceId, appId, partyId)
                .orElseThrow(() -> new PortalNotFoundException("Party not found"));
        if (party.isArchived()) {
            throw new PortalConflictException("party_archived", "Party is archived");
        }

        String rawEmail = (emailOverride != null && !emailOverride.isBlank())
                ? emailOverride
                : extractPartyEmail(party.dataJson());
        if (rawEmail == null || rawEmail.isBlank() || !rawEmail.contains("@")) {
            throw new PortalBadRequestException("Party email is required");
        }
        String email = rawEmail.trim().toLowerCase(Locale.ROOT);

        Instant now = clock.instant();
        portalInviteStore.revokeUnusedForParty(workspaceId, appId, partyId, now);

        byte[] tokenBytes = new byte[32];
        SECURE_RANDOM.nextBytes(tokenBytes);
        String rawToken = Base64.getUrlEncoder().withoutPadding().encodeToString(tokenBytes);
        String tokenHash = sha256Hex(rawToken);
        Instant expiresAt = now.plus(7, ChronoUnit.DAYS);
        UUID inviteId = UUID.randomUUID();

        portalInviteStore.insertInvite(inviteId, workspaceId, appId, partyId, email, tokenHash, userId, expiresAt, now);

        String baseUrl = (appBaseUrl != null && !appBaseUrl.isBlank()) ? appBaseUrl : "http://localhost:3000";
        String acceptLink = baseUrl + "/portal/accept?token=" + rawToken;
        outboxRepository.save(new EmailOutbox(
                UUID.randomUUID(),
                EmailOutbox.KIND_VERIFY_EMAIL,
                email,
                "Your FollowWise portal invite",
                "You have been invited to view your FollowWise portal: " + acceptLink,
                now
        ));

        auditEventStore.record(workspaceId, appId, userId, ACTION_PORTAL_INVITED, partyId);

        return new PortalDtos.PortalInviteResponse(inviteId, maskEmail(email), expiresAt);
    }

    @Transactional(readOnly = true)
    public PortalDtos.PortalStatusResponse getPortalStatus(
            UUID workspaceId, UUID appId, UUID partyId, UUID userId
    ) {
        accessService.requirePermission(workspaceId, userId, Permission.VIEW_DATA);

        appStore.findAppByIdAndWorkspaceId(appId, workspaceId)
                .orElseThrow(() -> new PortalNotFoundException("App not found"));
        PartyRecord party = partyStore.findById(workspaceId, appId, partyId)
                .orElseThrow(() -> new PortalNotFoundException("Party not found"));

        Instant now = clock.instant();
        Optional<PortalInviteStore.PortalInviteRecord> latest = portalInviteStore.findLatestByParty(workspaceId, appId, partyId);
        boolean pending = latest.map(inv -> inv.isPending(now)).orElse(false);
        String masked = latest.filter(inv -> inv.isPending(now)).map(inv -> maskEmail(inv.email())).orElse(null);

        return new PortalDtos.PortalStatusResponse(party.portalUserId() != null, pending, masked);
    }

    @Transactional
    public void revokePortalAccess(UUID workspaceId, UUID appId, UUID partyId, UUID userId) {
        accessService.requirePermission(workspaceId, userId, Permission.MANAGE_APPS);

        appStore.findAppByIdAndWorkspaceId(appId, workspaceId)
                .orElseThrow(() -> new PortalNotFoundException("App not found"));
        partyStore.findById(workspaceId, appId, partyId)
                .orElseThrow(() -> new PortalNotFoundException("Party not found"));

        Instant now = clock.instant();
        partyStore.setPortalUserId(workspaceId, appId, partyId, null, now);
        portalInviteStore.revokeUnusedForParty(workspaceId, appId, partyId, now);
        auditEventStore.record(workspaceId, appId, userId, ACTION_PORTAL_REVOKED, partyId);
    }

    @Transactional(readOnly = true)
    public PortalDtos.PortalInviteInfoResponse inspectInvite(String rawToken) {
        if (rawToken == null || rawToken.isBlank()) {
            throw new PortalBadRequestException("Invalid token");
        }
        Instant now = clock.instant();
        PortalInviteStore.PortalInviteRecord invite = portalInviteStore.findByTokenHash(sha256Hex(rawToken.trim()))
                .filter(inv -> inv.isPending(now))
                .orElseThrow(() -> new PortalBadRequestException("Invalid or expired invite"));

        AppRecord app = appStore.findAppByIdAndWorkspaceId(invite.appId(), invite.workspaceId())
                .orElseThrow(() -> new PortalNotFoundException("App not found"));
        if (app.isArchived()) {
            throw new PortalConflictException("app_archived", "App is archived");
        }
        PartyRecord party = partyStore.findById(invite.workspaceId(), invite.appId(), invite.partyId())
                .orElseThrow(() -> new PortalNotFoundException("Party not found"));
        if (party.isArchived()) {
            throw new PortalConflictException("party_archived", "Party is archived");
        }

        boolean existingAccount = userRepository.existsByEmail(invite.email());
        return new PortalDtos.PortalInviteInfoResponse(
                party.displayName(),
                app.name(),
                maskEmail(invite.email()),
                existingAccount
        );
    }

    @Transactional
    public AuthResult acceptInvite(PortalDtos.PortalAcceptRequest req, String clientIp) {
        authRateLimiter.checkAuthBurst(clientIp);
        if (req == null || req.token() == null || req.token().isBlank()) {
            throw new PortalBadRequestException("Invalid token");
        }

        Instant now = clock.instant();
        PortalInviteStore.PortalInviteRecord invite = portalInviteStore.findByTokenHash(sha256Hex(req.token().trim()))
                .filter(inv -> inv.isPending(now))
                .orElseThrow(() -> new PortalBadRequestException("Invalid or expired invite"));

        AppRecord app = appStore.findAppByIdAndWorkspaceId(invite.appId(), invite.workspaceId())
                .orElseThrow(() -> new PortalNotFoundException("App not found"));
        if (app.isArchived()) {
            throw new PortalConflictException("app_archived", "App is archived");
        }
        PartyRecord party = partyStore.findById(invite.workspaceId(), invite.appId(), invite.partyId())
                .orElseThrow(() -> new PortalNotFoundException("Party not found"));
        if (party.isArchived()) {
            throw new PortalConflictException("party_archived", "Party is archived");
        }

        String normalizedEmail = invite.email().trim().toLowerCase(Locale.ROOT);
        User user = userRepository.findByEmail(normalizedEmail).orElse(null);
        if (user == null) {
            if (Boolean.FALSE.equals(req.termsAccepted())) {
                throw new PortalBadRequestException("Terms must be accepted");
            }
            if (req.password() == null || req.password().isBlank()) {
                throw new PortalBadRequestException("Password is required");
            }
            try {
                passwordService.validatePassword(req.password());
            } catch (IllegalArgumentException e) {
                throw new PortalBadRequestException("Invalid password");
            }
            user = new User(UUID.randomUUID(), normalizedEmail, passwordService.encode(req.password()), now);
            user.setEmailVerifiedAt(now);
            user.setTermsVersion("2026-12");
            user.setTermsAcceptedAt(now);
            user = userRepository.saveAndFlush(user);
        } else if (user.getEmailVerifiedAt() == null) {
            user.setEmailVerifiedAt(now);
            user = userRepository.saveAndFlush(user);
        }

        if (membershipRepository.findByWorkspaceIdAndUserId(invite.workspaceId(), user.getId()).isEmpty()) {
            membershipRepository.saveAndFlush(new Membership(
                    UUID.randomUUID(), user.getId(), invite.workspaceId(), Role.PORTAL_USER, now
            ));
        }

        partyStore.setPortalUserId(invite.workspaceId(), invite.appId(), invite.partyId(), user.getId(), now);
        portalInviteStore.markAccepted(invite.workspaceId(), invite.id(), now);

        String accessToken = tokenService.issueAccessToken(user.getId(), now);
        String rawRefreshToken = tokenService.generateRawRefreshToken();
        Instant refreshExpiresAt = now.plus(Duration.ofDays(jwtProperties.getRefreshTtlDays()));
        refreshTokenRepository.save(new RefreshToken(
                UUID.randomUUID(),
                user.getId(),
                UUID.randomUUID(),
                tokenService.hashToken(rawRefreshToken),
                now,
                refreshExpiresAt
        ));

        return new AuthResult(accessToken, rawRefreshToken, user.getId(), normalizedEmail);
    }

    @Transactional(readOnly = true)
    public List<PortalDtos.PortalPartyItem> listPortalParties(UUID userId) {
        return portalStore.findPortalPartiesByUserId(userId).stream()
                .map(r -> new PortalDtos.PortalPartyItem(
                        r.partyId(),
                        r.workspaceId(),
                        r.appId(),
                        r.appName(),
                        FormsService.resolveAppIcon(r.appIcon(), r.templateKey()),
                        r.partyType(),
                        r.displayName(),
                        "USD"
                ))
                .toList();
    }

    @Transactional(readOnly = true)
    public PortalDtos.PortalSummaryResponse getPortalPartySummary(UUID partyId, UUID userId) {
        PortalStore.PortalPartyRow partyRow = portalStore.findPortalPartyByIdAndUserId(partyId, userId)
                .filter(r -> !r.isArchived())
                .orElseThrow(() -> new PortalNotFoundException("Party not found"));

        UUID workspaceId = partyRow.workspaceId();
        UUID appId = partyRow.appId();

        LedgerSummaryResponse summary = ledgerStore.computePartySummary(workspaceId, appId, partyId);
        LocalDate today = resolveAppToday(workspaceId, appId);
        List<ChargeResponse> charges = ledgerStore.findChargesPage(workspaceId, appId, partyId, null, today, 0, 50)
                .stream()
                .map(s -> {
                    LedgerEntry c = s.chargeEntry();
                    return new ChargeResponse(
                            c.id(), c.workspaceId(), c.appId(), c.partyId(),
                            c.kind(), c.scheduleId(), c.periodKey(), c.label(),
                            c.amountCents(), s.outstandingCents(), c.currency(),
                            c.dueDate(), s.status(), c.createdAt(), null
                    );
                })
                .toList();

        List<DocumentRequestRecord> reqs = documentRequestStore.findByParty(workspaceId, appId, partyId);
        List<PortalDtos.PortalDocumentRequestItem> docItems = reqs.stream()
                .filter(r -> r.cancelledAt() == null)
                .map(r -> {
                    List<DocumentVersionResponse> versions = documentStore.findVersionsByRequest(workspaceId, appId, r.id())
                            .stream()
                            .map(DocumentVersionResponse::from)
                            .toList();
                    return new PortalDtos.PortalDocumentRequestItem(
                            r.id(),
                            r.label(),
                            r.status(),
                            r.statusReason(),
                            r.dueDate(),
                            r.expiresOn(),
                            r.required(),
                            versions
                    );
                })
                .toList();

        PortalDtos.PortalPartyItem partyItem = new PortalDtos.PortalPartyItem(
                partyRow.partyId(),
                workspaceId,
                appId,
                partyRow.appName(),
                FormsService.resolveAppIcon(partyRow.appIcon(), partyRow.templateKey()),
                partyRow.partyType(),
                partyRow.displayName(),
                "USD"
        );

        String ledgerMode = "charges";
        boolean hasChecklists = !docItems.isEmpty();
        List<PortalDtos.PortalFieldItem> profileFields = List.of();

        Optional<AppRecord> appOpt = appStore.findAppByIdAndWorkspaceId(appId, workspaceId);
        if (appOpt.isPresent()) {
            Optional<AppDefinitionVersionRecord> verOpt = appStore.findVersion(appId, appOpt.get().currentVersion());
            if (verOpt.isPresent()) {
                try {
                    JsonNode def = jsonMapper.readTree(verOpt.get().definition());
                    boolean hasSchedules = hasNonArchivedItem(def.path("chargeSchedules"), null);
                    ledgerMode = FormsService.resolveLedgerMode(def, hasSchedules);
                    hasChecklists = hasNonArchivedItem(def.path("documentChecklists"), partyRow.partyType()) || !docItems.isEmpty();
                    PartyRecord partyRecord = partyStore.findById(workspaceId, appId, partyId).orElse(null);
                    profileFields = buildProfileFields(def, partyRow.partyType(), partyRecord, workspaceId, appId);
                } catch (Exception ignored) {
                }
            }
        }

        return new PortalDtos.PortalSummaryResponse(
                partyItem,
                ledgerMode,
                hasChecklists,
                profileFields,
                summary,
                charges,
                docItems
        );
    }

    private static boolean hasNonArchivedItem(JsonNode arrayNode, String partyTypeFilter) {
        if (arrayNode == null || !arrayNode.isArray()) {
            return false;
        }
        for (JsonNode item : arrayNode) {
            if (item.path("archived").asBoolean(false)) {
                continue;
            }
            if (partyTypeFilter == null || partyTypeFilter.equals(item.path("partyType").asText(""))) {
                return true;
            }
        }
        return false;
    }

    private List<PortalDtos.PortalFieldItem> buildProfileFields(
            JsonNode def,
            String partyTypeId,
            PartyRecord partyRecord,
            UUID workspaceId,
            UUID appId
    ) {
        if (partyRecord == null || partyRecord.dataJson() == null) {
            return List.of();
        }
        JsonNode partyData;
        try {
            partyData = jsonMapper.readTree(partyRecord.dataJson());
        } catch (Exception e) {
            return List.of();
        }
        JsonNode partyTypes = def.path("partyTypes");
        if (!partyTypes.isArray()) {
            return List.of();
        }
        List<PortalDtos.PortalFieldItem> result = new ArrayList<>();
        for (JsonNode pt : partyTypes) {
            if (!partyTypeId.equals(pt.path("id").asText(""))) {
                continue;
            }
            JsonNode fields = pt.path("fields");
            if (!fields.isArray()) {
                break;
            }
            for (JsonNode field : fields) {
                if (field.path("hidden").asBoolean(false) || field.path("archived").asBoolean(false)) {
                    continue;
                }
                String fieldId = field.path("id").asText("");
                String label = field.path("label").asText(fieldId);
                String type = field.path("type").asText("text");
                JsonNode valNode = partyData.get(fieldId);
                if (valNode == null || valNode.isNull()) {
                    continue;
                }
                String formatted = formatFieldValue(type, valNode, field, workspaceId, appId);
                if (formatted != null && !formatted.isBlank()) {
                    result.add(new PortalDtos.PortalFieldItem(fieldId, label, type, formatted));
                }
            }
            break;
        }
        return result;
    }

    private String formatFieldValue(
            String type,
            JsonNode valNode,
            JsonNode fieldDef,
            UUID workspaceId,
            UUID appId
    ) {
        if ("money".equals(type) && valNode.isNumber()) {
            long cents = valNode.asLong();
            long abs = Math.abs(cents);
            String sign = cents < 0 ? "-" : "";
            return sign + "$" + (abs / 100) + "." + String.format("%02d", abs % 100);
        }
        String raw = valNode.asText("");
        if (raw.isBlank()) {
            return "";
        }
        if ("select".equals(type) && fieldDef.path("options").isArray()) {
            for (JsonNode opt : fieldDef.path("options")) {
                if (raw.equals(opt.path("id").asText(""))) {
                    return opt.path("label").asText(raw);
                }
            }
        }
        if ("record_ref".equals(type)) {
            try {
                UUID targetId = UUID.fromString(raw);
                return recordStore.findById(workspaceId, appId, targetId)
                        .map(RecordRow::displayName)
                        .orElse(raw);
            } catch (IllegalArgumentException ignored) {
                return raw;
            }
        }
        return raw;
    }

    public UploadDocumentResult uploadPortalDocument(
            UUID partyId, UUID requestId, UUID userId, byte[] bytes, String rawFilename
    ) {
        PortalStore.PortalPartyRow partyRow = portalStore.findPortalPartyByIdAndUserId(partyId, userId)
                .orElseThrow(() -> new PortalNotFoundException("Party not found"));
        if (partyRow.appArchivedAt() != null) {
            throw new PortalConflictException("app_archived", "App is archived");
        }
        if (partyRow.partyArchivedAt() != null) {
            throw new PortalConflictException("party_archived", "Party is archived");
        }

        return documentService.uploadDocumentForPortal(
                partyRow.workspaceId(), partyRow.appId(), partyId, requestId, userId, bytes, rawFilename
        );
    }

    public DocumentDownload downloadPortalDocument(
            UUID partyId, UUID requestId, UUID versionId, UUID userId
    ) {
        PortalStore.PortalPartyRow partyRow = portalStore.findPortalPartyByIdAndUserId(partyId, userId)
                .filter(r -> !r.isArchived())
                .orElseThrow(() -> new PortalNotFoundException("Party not found"));

        return documentService.getDocumentDownloadForPortal(
                partyRow.workspaceId(), partyRow.appId(), partyId, requestId, versionId
        );
    }

    private LocalDate resolveAppToday(UUID workspaceId, UUID appId) {
        AppRecord app = appStore.findAppByIdAndWorkspaceId(appId, workspaceId).orElse(null);
        if (app == null) {
            return LocalDate.now(clock);
        }
        AppDefinitionVersionRecord ver = appStore.findVersion(appId, app.currentVersion()).orElse(null);
        if (ver != null) {
            try {
                JsonNode def = jsonMapper.readTree(ver.definition());
                String tz = def.path("timezone").asText("UTC");
                return LocalDate.now(clock.withZone(ZoneId.of(tz)));
            } catch (Exception ignored) {
            }
        }
        return LocalDate.now(clock);
    }

    private String extractPartyEmail(String dataJson) {
        if (dataJson == null || dataJson.isBlank()) {
            return null;
        }
        try {
            JsonNode node = jsonMapper.readTree(dataJson);
            return node.hasNonNull("email") ? node.get("email").asText() : null;
        } catch (Exception e) {
            return null;
        }
    }

    private static String sha256Hex(String input) {
        try {
            MessageDigest md = MessageDigest.getInstance("SHA-256");
            byte[] digest = md.digest(input.getBytes(StandardCharsets.UTF_8));
            return HexFormat.of().formatHex(digest);
        } catch (Exception e) {
            throw new IllegalStateException("SHA-256 unavailable", e);
        }
    }

    static String maskEmail(String email) {
        if (email == null || !email.contains("@")) {
            return "***";
        }
        int at = email.indexOf('@');
        String local = email.substring(0, at);
        String domain = email.substring(at);
        if (local.isEmpty()) {
            return "***" + domain;
        }
        return local.charAt(0) + "***" + domain;
    }
}
