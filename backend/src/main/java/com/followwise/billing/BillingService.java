package com.followwise.billing;

import com.followwise.app.AppStore;
import com.followwise.audit.AuditEventStore;
import com.followwise.identity.SystemUser;
import com.followwise.workspace.AccessService;
import com.followwise.workspace.Permission;
import com.followwise.workspace.WorkspaceNotFoundException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.function.Function;
import java.util.stream.Collectors;

@Service
public class BillingService {

    public static final String BILLING_CHECKOUT_STARTED = "BILLING_CHECKOUT_STARTED";
    public static final String BILLING_PLAN_UPDATED = "BILLING_PLAN_UPDATED";

    private final Map<String, BillingProvider> providersByKey;
    private final BillingProperties properties;
    private final BillingStore billingStore;
    private final AccessService accessService;
    private final AppStore appStore;
    private final AuditEventStore auditEventStore;

    public BillingService(
            List<BillingProvider> providers,
            BillingProperties properties,
            BillingStore billingStore,
            AccessService accessService,
            AppStore appStore,
            AuditEventStore auditEventStore
    ) {
        this.providersByKey = providers.stream()
                .collect(Collectors.toUnmodifiableMap(BillingProvider::providerKey, Function.identity()));
        this.properties = properties;
        this.billingStore = billingStore;
        this.accessService = accessService;
        this.appStore = appStore;
        this.auditEventStore = auditEventStore;
    }

    private BillingProvider activeProvider() {
        BillingProvider provider = providersByKey.get(properties.getProvider());
        if (provider == null) {
            throw new BillingNotConfiguredException("Billing provider is not configured");
        }
        return provider;
    }

    @Transactional(readOnly = true)
    public BillingSummaryResponse getBillingSummary(UUID workspaceId, UUID userId) {
        accessService.requirePermission(workspaceId, userId, Permission.MANAGE_APPS);

        BillingStore.WorkspaceBillingRow row = billingStore.findWorkspaceBilling(workspaceId)
                .orElseThrow(() -> new WorkspaceNotFoundException("Workspace not found"));
        long activeApps = appStore.countActiveApps(workspaceId);
        int maxActiveApps = properties.maxActiveAppsForPlan(row.planTier());
        boolean portalAvailable = row.billingCustomerId() != null && !row.billingCustomerId().isBlank();

        return new BillingSummaryResponse(
                row.planTier(),
                row.billingStatus(),
                properties.getProvider(),
                maxActiveApps,
                activeApps,
                row.currentPeriodEnd(),
                portalAvailable
        );
    }

    @Transactional
    public BillingSessionResponse createCheckoutSession(UUID workspaceId, UUID userId) {
        accessService.requirePermission(workspaceId, userId, Permission.MANAGE_APPS);

        BillingStore.WorkspaceBillingRow row = billingStore.findWorkspaceBilling(workspaceId)
                .orElseThrow(() -> new WorkspaceNotFoundException("Workspace not found"));
        String email = billingStore.findUserEmail(userId).orElse(null);

        String url = activeProvider().createCheckoutSession(workspaceId, email, row.billingCustomerId());
        auditEventStore.record(workspaceId, null, userId, BILLING_CHECKOUT_STARTED, workspaceId);
        return new BillingSessionResponse(url);
    }

    @Transactional(readOnly = true)
    public BillingSessionResponse createPortalSession(UUID workspaceId, UUID userId) {
        accessService.requirePermission(workspaceId, userId, Permission.MANAGE_APPS);

        BillingStore.WorkspaceBillingRow row = billingStore.findWorkspaceBilling(workspaceId)
                .orElseThrow(() -> new WorkspaceNotFoundException("Workspace not found"));
        if (row.billingCustomerId() == null || row.billingCustomerId().isBlank()) {
            throw new BillingNotConfiguredException("Billing customer is not configured");
        }

        String url = activeProvider().createPortalSession(workspaceId, row.billingCustomerId());
        return new BillingSessionResponse(url);
    }

    @Transactional
    public BillingWebhookResponse processWebhook(byte[] rawBody, Map<String, String> headers) {
        BillingProvider provider = activeProvider();
        BillingWebhookEvent event = provider.verifyAndParseWebhook(rawBody, headers);

        int inserted = billingStore.insertBillingEventIfAbsent(
                provider.providerKey(),
                event.externalEventId(),
                event.workspaceId(),
                event.eventType()
        );
        if (inserted == 0) {
            return new BillingWebhookResponse(true, true);
        }

        int updated = billingStore.updateWorkspaceBilling(
                event.workspaceId(),
                event.planTier(),
                event.billingStatus(),
                provider.providerKey(),
                event.customerId(),
                event.subscriptionId(),
                event.currentPeriodEnd()
        );
        if (updated == 0) {
            throw new BillingWebhookVerificationException("Unknown workspace");
        }

        auditEventStore.record(
                event.workspaceId(),
                null,
                SystemUser.ID,
                BILLING_PLAN_UPDATED,
                event.workspaceId()
        );
        return new BillingWebhookResponse(true, false);
    }
}
