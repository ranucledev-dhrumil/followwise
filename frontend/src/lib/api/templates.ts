import type { components } from "./schema";
import { requestJson } from "./http";

export type TemplateSummary = components["schemas"]["TemplateSummaryResponse"] & {
  key: string;
  name: string;
};

export type TemplateDefinition = components["schemas"]["JsonNode"];

export async function listTemplates(): Promise<TemplateSummary[]> {
  return requestJson<TemplateSummary[]>("/api/templates");
}

export async function getTemplate(key: string): Promise<TemplateDefinition> {
  return requestJson<TemplateDefinition>(
    `/api/templates/${encodeURIComponent(key)}`
  );
}
