import type { components } from "./schema";
import { requestJson } from "./http";

export type WidgetResult = components["schemas"]["WidgetResult"] & {
  id: string;
  type: string;
  label: string;
  status: string;
  reason?: string | null;
  data?: unknown;
};

export type DashboardResponse = Omit<
  components["schemas"]["DashboardResponse"],
  "widgets"
> & {
  definitionVersion: number;
  today: string;
  month: string;
  generatedAt: string;
  widgets: WidgetResult[];
};

export async function getDashboard(
  workspaceId: string,
  appId: string,
  month?: string
): Promise<DashboardResponse> {
  const query = month ? `?month=${encodeURIComponent(month)}` : "";
  return requestJson<DashboardResponse>(
    `/api/workspaces/${encodeURIComponent(workspaceId)}/apps/${encodeURIComponent(appId)}/dashboard${query}`
  );
}
