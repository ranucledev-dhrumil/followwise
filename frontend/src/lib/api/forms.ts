import type { components } from "./schema";
import { requestJson } from "./http";

export type PartyTypeForm = components["schemas"]["PartyTypeForm"] & {
  id: string;
  label: string;
};

export type FormsResponse = Omit<
  components["schemas"]["FormsResponse"],
  "partyTypes"
> & {
  definitionVersion: number;
  appName: string;
  timezone: string;
  currency: string;
  partyTypes: PartyTypeForm[];
};

export async function getForms(
  workspaceId: string,
  appId: string
): Promise<FormsResponse> {
  return requestJson<FormsResponse>(
    `/api/workspaces/${encodeURIComponent(workspaceId)}/apps/${encodeURIComponent(appId)}/forms`
  );
}
