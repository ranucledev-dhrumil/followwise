import type { components } from "./schema";
import type { ChargeItem, LedgerSummary } from "./ledger";
import type { DocumentVersionItem } from "./documents";
import { requestJson, requestRaw } from "./http";

export type PortalInviteResponse = components["schemas"]["PortalInviteResponse"] & {
  inviteId: string;
  emailMasked: string;
  expiresAt: string;
};

export type PortalStatusResponse = components["schemas"]["PortalStatusResponse"] & {
  linked: boolean;
  pendingInvite: boolean;
  invitedEmailMasked?: string | null;
};

export type PortalInviteInfoResponse = components["schemas"]["PortalInviteInfoResponse"] & {
  partyDisplayName: string;
  appName: string;
  emailMasked: string;
  existingAccount: boolean;
};

export type PortalAcceptBody = {
  token: string;
  password?: string;
  termsAccepted?: boolean;
};

export type AuthResponse = components["schemas"]["AuthResponse"] & {
  accessToken: string;
  userId: string;
  email: string;
};

export type PortalPartyItem = components["schemas"]["PortalPartyItem"] & {
  partyId: string;
  workspaceId: string;
  appId: string;
  appName: string;
  partyType: string;
  displayName: string;
  currency: string;
};

export type PortalDocumentRequestItem = {
  requestId: string;
  label: string;
  status: string;
  statusReason?: string | null;
  dueDate?: string | null;
  expiresOn?: string | null;
  required: boolean;
  versions: DocumentVersionItem[];
};

export type PortalFieldItem = {
  id: string;
  label: string;
  type: string;
  value: string;
};

export type PortalSummaryResponse = {
  party: PortalPartyItem;
  ledgerMode?: string;
  hasChecklists?: boolean;
  profileFields?: PortalFieldItem[];
  ledgerSummary: LedgerSummary;
  charges: ChargeItem[];
  documentRequests: PortalDocumentRequestItem[];
};

export async function getPartyPortalStatus(
  workspaceId: string,
  appId: string,
  partyId: string
): Promise<PortalStatusResponse> {
  return requestJson<PortalStatusResponse>(
    `/api/workspaces/${encodeURIComponent(workspaceId)}/apps/${encodeURIComponent(appId)}/parties/${encodeURIComponent(partyId)}/portal-status`
  );
}

export async function invitePartyToPortal(
  workspaceId: string,
  appId: string,
  partyId: string,
  email?: string
): Promise<PortalInviteResponse> {
  return requestJson<PortalInviteResponse>(
    `/api/workspaces/${encodeURIComponent(workspaceId)}/apps/${encodeURIComponent(appId)}/parties/${encodeURIComponent(partyId)}/portal-invite`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(email ? { email } : {}),
    }
  );
}

export async function revokePartyPortalAccess(
  workspaceId: string,
  appId: string,
  partyId: string
): Promise<void> {
  await requestRaw(
    `/api/workspaces/${encodeURIComponent(workspaceId)}/apps/${encodeURIComponent(appId)}/parties/${encodeURIComponent(partyId)}/portal-access`,
    { method: "DELETE" }
  );
}

export async function inspectPortalInvite(
  token: string
): Promise<PortalInviteInfoResponse> {
  return requestJson<PortalInviteInfoResponse>(
    `/api/auth/portal-invite?token=${encodeURIComponent(token)}`
  );
}

export async function acceptPortalInvite(
  body: PortalAcceptBody
): Promise<AuthResponse> {
  return requestJson<AuthResponse>("/api/auth/portal-accept", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "X-FollowWise-Client": "web",
    },
    body: JSON.stringify(body),
  });
}

export async function listPortalParties(): Promise<PortalPartyItem[]> {
  return requestJson<PortalPartyItem[]>("/api/portal/parties");
}

export async function getPortalPartySummary(
  partyId: string
): Promise<PortalSummaryResponse> {
  return requestJson<PortalSummaryResponse>(
    `/api/portal/parties/${encodeURIComponent(partyId)}/summary`
  );
}

export async function uploadPortalDocument(
  partyId: string,
  requestId: string,
  file: Blob,
  filename?: string
): Promise<DocumentVersionItem> {
  const resolvedName =
    filename ?? (typeof File !== "undefined" && file instanceof File ? file.name : "document");
  return requestJson<DocumentVersionItem>(
    `/api/portal/parties/${encodeURIComponent(partyId)}/documents/${encodeURIComponent(requestId)}/upload`,
    {
      method: "POST",
      headers: {
        "X-Filename": encodeURIComponent(resolvedName),
        "Content-Type": file.type || "application/octet-stream",
      },
      body: file,
    }
  );
}

export async function downloadPortalDocument(
  partyId: string,
  requestId: string,
  versionId: string
): Promise<{ blob: Blob; filename: string }> {
  const res = await requestRaw(
    `/api/portal/parties/${encodeURIComponent(partyId)}/documents/${encodeURIComponent(requestId)}/versions/${encodeURIComponent(versionId)}/download`
  );
  const cd = res.headers?.get?.("Content-Disposition") ?? "";
  let filename = "document";
  const match = cd.match(/filename\*?=(?:UTF-8''|")?([^";]+)/i);
  if (match && match[1]) {
    try {
      filename = decodeURIComponent(match[1].replace(/"/g, "").trim());
    } catch {
      filename = match[1].replace(/"/g, "").trim();
    }
  }
  const blob = await res.blob();
  return { blob, filename };
}
