import type { components } from "./schema";
import { requestJson } from "./http";

export type WorkspaceRole = "OWNER" | "STAFF" | "PORTAL_USER" | string;

export interface MeWorkspace {
  workspaceId: string;
  workspaceName: string;
  role: WorkspaceRole;
}

export type MeResponse = Omit<
  components["schemas"]["UserProfileResponse"],
  "workspaces"
> & {
  id: string;
  email: string;
  emailVerified: boolean;
  workspaces: MeWorkspace[];
};

export async function getMe(): Promise<MeResponse> {
  return requestJson<MeResponse>("/api/me");
}
