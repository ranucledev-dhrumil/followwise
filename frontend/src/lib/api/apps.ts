import type { components } from "./schema";
import { requestJson } from "./http";

export type AppSummary = components["schemas"]["AppSummaryResponse"] & {
  id: string;
  workspaceId: string;
  name: string;
  templateKey: string;
  currentVersion: number;
};

export type AppDetail = components["schemas"]["AppResponse"] & {
  id: string;
  workspaceId: string;
  name: string;
  templateKey: string;
  currentVersion: number;
};

export interface CreateAppBody {
  templateKey: string;
  name: string;
  timezone?: string;
  icon?: string;
}

export async function listApps(
  workspaceId: string,
  archived: boolean = false
): Promise<AppSummary[]> {
  const query = archived ? "?archived=true" : "";
  return requestJson<AppSummary[]>(
    `/api/workspaces/${encodeURIComponent(workspaceId)}/apps${query}`
  );
}

export async function createApp(
  workspaceId: string,
  body: CreateAppBody
): Promise<AppDetail> {
  return requestJson<AppDetail>(
    `/api/workspaces/${encodeURIComponent(workspaceId)}/apps`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    }
  );
}

export interface UpdateAppDefinitionBody {
  expectedVersion: number;
  definition: Record<string, unknown>;
  note?: string;
}

export async function getApp(
  workspaceId: string,
  appId: string
): Promise<AppDetail> {
  return requestJson<AppDetail>(
    `/api/workspaces/${encodeURIComponent(workspaceId)}/apps/${encodeURIComponent(appId)}`
  );
}

export async function updateAppDefinition(
  workspaceId: string,
  appId: string,
  body: UpdateAppDefinitionBody
): Promise<AppDetail> {
  return requestJson<AppDetail>(
    `/api/workspaces/${encodeURIComponent(workspaceId)}/apps/${encodeURIComponent(appId)}/definition`,
    {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    }
  );
}
