import type { components } from "./schema";
import type { AppDetail } from "./apps";
import { requestJson } from "./http";

export type AiInterviewRequestBody = Omit<
  components["schemas"]["AiInterviewRequest"],
  "businessDescription" | "currentDefinition"
> & {
  businessDescription: string;
  answers?: string[];
  currentDefinition?: Record<string, unknown>;
};

export type AiInterviewResponse = Omit<
  components["schemas"]["AiInterviewResponse"],
  "definition" | "followUpQuestions" | "usedFallback" | "provider"
> & {
  followUpQuestions: string[];
  definition: Record<string, unknown>;
  usedFallback: boolean;
  provider: string;
};

export type CreateCustomAppBody = {
  name: string;
  timezone?: string;
  definition: Record<string, unknown>;
};

export async function previewAiInterview(
  workspaceId: string,
  body: AiInterviewRequestBody
): Promise<AiInterviewResponse> {
  return requestJson<AiInterviewResponse>(
    `/api/workspaces/${encodeURIComponent(workspaceId)}/ai/interview`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    }
  );
}

export async function createCustomApp(
  workspaceId: string,
  body: CreateCustomAppBody
): Promise<AppDetail> {
  return requestJson<AppDetail>(
    `/api/workspaces/${encodeURIComponent(workspaceId)}/apps/custom`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    }
  );
}
