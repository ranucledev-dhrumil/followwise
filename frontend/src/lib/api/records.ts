import type { components } from "./schema";
import { requestJson } from "./http";

export type RecordItem = Omit<components["schemas"]["RecordResponse"], "data"> & {
  id: string;
  type: string;
  displayName: string;
  version: number;
  archived: boolean;
  data: Record<string, unknown>;
};

export type PageResponseRecord = Omit<
  components["schemas"]["PageResponseRecordResponse"],
  "items"
> & {
  items: RecordItem[];
  page: number;
  size: number;
  total: number;
};

export interface ListRecordsParams {
  type?: string;
  q?: string;
  archived?: boolean;
  page?: number;
  size?: number;
}

export async function listRecords(
  workspaceId: string,
  appId: string,
  params?: ListRecordsParams
): Promise<PageResponseRecord> {
  const search = new URLSearchParams();
  if (params?.type) search.set("type", params.type);
  if (params?.q && params.q.trim()) search.set("q", params.q.trim());
  if (params?.archived !== undefined) {
    search.set("archived", String(params.archived));
  }
  if (params?.page !== undefined) search.set("page", String(params.page));
  if (params?.size !== undefined) search.set("size", String(params.size));
  const qs = search.toString();
  const query = qs ? `?${qs}` : "";

  return requestJson<PageResponseRecord>(
    `/api/workspaces/${encodeURIComponent(workspaceId)}/apps/${encodeURIComponent(appId)}/records${query}`
  );
}
