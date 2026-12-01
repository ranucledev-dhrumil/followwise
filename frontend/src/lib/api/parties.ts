import type { components } from "./schema";
import { requestJson } from "./http";

export type PartyRecord = Omit<components["schemas"]["PartyResponse"], "data"> & {
  id: string;
  type: string;
  displayName: string;
  version: number;
  archived: boolean;
  remindersPaused: boolean;
  data: Record<string, unknown>;
};

export type PageResponseParty = Omit<
  components["schemas"]["PageResponsePartyResponse"],
  "items"
> & {
  items: PartyRecord[];
  page: number;
  size: number;
  total: number;
};

export interface ListPartiesParams {
  type?: string;
  q?: string;
  archived?: boolean;
  page?: number;
  size?: number;
}

export interface CreatePartyBody {
  type: string;
  data: Record<string, unknown>;
}

export interface UpdatePartyBody {
  expectedVersion: number;
  data: Record<string, unknown>;
}

function buildQuery(params?: ListPartiesParams): string {
  if (!params) return "";
  const search = new URLSearchParams();
  if (params.type) search.set("type", params.type);
  if (params.q && params.q.trim()) search.set("q", params.q.trim());
  if (params.archived !== undefined) {
    search.set("archived", String(params.archived));
  }
  if (params.page !== undefined) search.set("page", String(params.page));
  if (params.size !== undefined) search.set("size", String(params.size));
  const qs = search.toString();
  return qs ? `?${qs}` : "";
}

export async function listParties(
  workspaceId: string,
  appId: string,
  params?: ListPartiesParams
): Promise<PageResponseParty> {
  const query = buildQuery(params);
  return requestJson<PageResponseParty>(
    `/api/workspaces/${encodeURIComponent(workspaceId)}/apps/${encodeURIComponent(appId)}/parties${query}`
  );
}

export async function getParty(
  workspaceId: string,
  appId: string,
  partyId: string
): Promise<PartyRecord> {
  return requestJson<PartyRecord>(
    `/api/workspaces/${encodeURIComponent(workspaceId)}/apps/${encodeURIComponent(appId)}/parties/${encodeURIComponent(partyId)}`
  );
}

export async function createParty(
  workspaceId: string,
  appId: string,
  body: CreatePartyBody
): Promise<PartyRecord> {
  return requestJson<PartyRecord>(
    `/api/workspaces/${encodeURIComponent(workspaceId)}/apps/${encodeURIComponent(appId)}/parties`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    }
  );
}

export async function updateParty(
  workspaceId: string,
  appId: string,
  partyId: string,
  body: UpdatePartyBody
): Promise<PartyRecord> {
  return requestJson<PartyRecord>(
    `/api/workspaces/${encodeURIComponent(workspaceId)}/apps/${encodeURIComponent(appId)}/parties/${encodeURIComponent(partyId)}`,
    {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    }
  );
}

export async function archiveParty(
  workspaceId: string,
  appId: string,
  partyId: string
): Promise<PartyRecord> {
  return requestJson<PartyRecord>(
    `/api/workspaces/${encodeURIComponent(workspaceId)}/apps/${encodeURIComponent(appId)}/parties/${encodeURIComponent(partyId)}/archive`,
    {
      method: "POST",
    }
  );
}

export async function restoreParty(
  workspaceId: string,
  appId: string,
  partyId: string
): Promise<PartyRecord> {
  return requestJson<PartyRecord>(
    `/api/workspaces/${encodeURIComponent(workspaceId)}/apps/${encodeURIComponent(appId)}/parties/${encodeURIComponent(partyId)}/restore`,
    {
      method: "POST",
    }
  );
}
