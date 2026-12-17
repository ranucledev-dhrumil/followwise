import type { components } from "./schema";
import { requestJson } from "./http";

export type BillingSummaryResponse = components["schemas"]["BillingSummaryResponse"] & {
  planTier: string;
  billingStatus: string;
  provider: string;
  maxActiveApps: number;
  activeAppsCount: number;
  currentPeriodEnd?: string;
  portalAvailable: boolean;
};

export type BillingSessionResponse = components["schemas"]["BillingSessionResponse"] & {
  url: string;
};

export async function getBilling(workspaceId: string): Promise<BillingSummaryResponse> {
  return requestJson<BillingSummaryResponse>(
    `/api/workspaces/${encodeURIComponent(workspaceId)}/billing`
  );
}

export async function createBillingCheckout(
  workspaceId: string
): Promise<BillingSessionResponse> {
  return requestJson<BillingSessionResponse>(
    `/api/workspaces/${encodeURIComponent(workspaceId)}/billing/checkout`,
    { method: "POST" }
  );
}

export async function createBillingPortal(
  workspaceId: string
): Promise<BillingSessionResponse> {
  return requestJson<BillingSessionResponse>(
    `/api/workspaces/${encodeURIComponent(workspaceId)}/billing/portal`,
    { method: "POST" }
  );
}
