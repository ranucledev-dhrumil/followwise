import type { components } from "./schema";
import { requestJson, requestRaw } from "./http";

export type DocumentVersionItem =
  components["schemas"]["DocumentVersionResponse"] & {
    id: string;
    versionNo: number;
    originalFilename: string;
    contentType: string;
    sizeBytes: number;
    uploadedAt: string;
  };

export type DocumentRequestItem = Omit<
  components["schemas"]["DocumentRequestResponse"],
  "versions"
> & {
  id: string;
  partyId: string;
  checklistId: string;
  itemId: string;
  label: string;
  required: boolean;
  status: string;
  version: number;
  overdue: boolean;
  expired: boolean;
  versions?: DocumentVersionItem[];
};

export type PageResponseDocumentRequest = Omit<
  components["schemas"]["PageResponseDocumentRequestResponse"],
  "items"
> & {
  items: DocumentRequestItem[];
  page: number;
  size: number;
  total: number;
};

export type AssignChecklistResult = Omit<
  components["schemas"]["AssignChecklistResponse"],
  "created"
> & {
  created: DocumentRequestItem[];
  skippedExisting: number;
};

export interface ListDocumentRequestsParams {
  status?: string;
  overdue?: boolean;
  expiringWithinDays?: number;
  partyId?: string;
  page?: number;
  size?: number;
}

export async function assignChecklist(
  workspaceId: string,
  appId: string,
  partyId: string,
  checklistId: string
): Promise<AssignChecklistResult> {
  return requestJson<AssignChecklistResult>(
    `/api/workspaces/${encodeURIComponent(workspaceId)}/apps/${encodeURIComponent(appId)}/parties/${encodeURIComponent(partyId)}/document-requests`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ checklistId }),
    }
  );
}

export async function listPartyDocumentRequests(
  workspaceId: string,
  appId: string,
  partyId: string
): Promise<DocumentRequestItem[]> {
  return requestJson<DocumentRequestItem[]>(
    `/api/workspaces/${encodeURIComponent(workspaceId)}/apps/${encodeURIComponent(appId)}/parties/${encodeURIComponent(partyId)}/document-requests`
  );
}

export async function listDocumentRequests(
  workspaceId: string,
  appId: string,
  params?: ListDocumentRequestsParams
): Promise<PageResponseDocumentRequest> {
  const search = new URLSearchParams();
  if (params?.status) search.set("status", params.status);
  if (params?.overdue !== undefined) {
    search.set("overdue", String(params.overdue));
  }
  if (params?.expiringWithinDays !== undefined) {
    search.set("expiringWithinDays", String(params.expiringWithinDays));
  }
  if (params?.partyId) search.set("partyId", params.partyId);
  if (params?.page !== undefined) search.set("page", String(params.page));
  if (params?.size !== undefined) search.set("size", String(params.size));
  const qs = search.toString();
  const query = qs ? `?${qs}` : "";

  return requestJson<PageResponseDocumentRequest>(
    `/api/workspaces/${encodeURIComponent(workspaceId)}/apps/${encodeURIComponent(appId)}/document-requests${query}`
  );
}

export async function getDocumentRequest(
  workspaceId: string,
  appId: string,
  requestId: string
): Promise<DocumentRequestItem> {
  return requestJson<DocumentRequestItem>(
    `/api/workspaces/${encodeURIComponent(workspaceId)}/apps/${encodeURIComponent(appId)}/document-requests/${encodeURIComponent(requestId)}`
  );
}

export async function uploadDocument(
  workspaceId: string,
  appId: string,
  requestId: string,
  file: Blob,
  filename: string
): Promise<DocumentVersionItem> {
  return requestJson<DocumentVersionItem>(
    `/api/workspaces/${encodeURIComponent(workspaceId)}/apps/${encodeURIComponent(appId)}/document-requests/${encodeURIComponent(requestId)}/documents`,
    {
      method: "POST",
      headers: {
        "X-Filename": encodeURIComponent(filename),
        "Content-Type": file.type || "application/octet-stream",
      },
      body: file,
    }
  );
}

export async function downloadDocument(
  workspaceId: string,
  appId: string,
  documentId: string
): Promise<Blob> {
  const res = await requestRaw(
    `/api/workspaces/${encodeURIComponent(workspaceId)}/apps/${encodeURIComponent(appId)}/documents/${encodeURIComponent(documentId)}/download`
  );
  return res.blob();
}

export async function approveDocumentRequest(
  workspaceId: string,
  appId: string,
  requestId: string,
  body: { expectedVersion: number; expiresOn?: string }
): Promise<DocumentRequestItem> {
  return requestJson<DocumentRequestItem>(
    `/api/workspaces/${encodeURIComponent(workspaceId)}/apps/${encodeURIComponent(appId)}/document-requests/${encodeURIComponent(requestId)}/approve`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    }
  );
}

export async function rejectDocumentRequest(
  workspaceId: string,
  appId: string,
  requestId: string,
  body: { expectedVersion: number; reason: string }
): Promise<DocumentRequestItem> {
  return requestJson<DocumentRequestItem>(
    `/api/workspaces/${encodeURIComponent(workspaceId)}/apps/${encodeURIComponent(appId)}/document-requests/${encodeURIComponent(requestId)}/reject`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    }
  );
}

export async function updateDocumentDueDate(
  workspaceId: string,
  appId: string,
  requestId: string,
  body: { expectedVersion: number; dueDate: string | null }
): Promise<DocumentRequestItem> {
  return requestJson<DocumentRequestItem>(
    `/api/workspaces/${encodeURIComponent(workspaceId)}/apps/${encodeURIComponent(appId)}/document-requests/${encodeURIComponent(requestId)}/due-date`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    }
  );
}

export async function cancelDocumentRequest(
  workspaceId: string,
  appId: string,
  requestId: string,
  body: { expectedVersion: number }
): Promise<DocumentRequestItem> {
  return requestJson<DocumentRequestItem>(
    `/api/workspaces/${encodeURIComponent(workspaceId)}/apps/${encodeURIComponent(appId)}/document-requests/${encodeURIComponent(requestId)}/cancel`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    }
  );
}

export async function purgeDocumentVersion(
  workspaceId: string,
  appId: string,
  documentId: string
): Promise<DocumentVersionItem> {
  return requestJson<DocumentVersionItem>(
    `/api/workspaces/${encodeURIComponent(workspaceId)}/apps/${encodeURIComponent(appId)}/documents/${encodeURIComponent(documentId)}/purge`,
    {
      method: "POST",
    }
  );
}
