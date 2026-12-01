import { apiFetch } from "@/lib/api";
import { mapApiError, toAppError, type ProblemDetailBody } from "./errors";

export async function requestJson<T>(
  path: string,
  init?: RequestInit
): Promise<T> {
  let response: Response;
  try {
    response = await apiFetch(path, init);
  } catch (err) {
    throw toAppError(err);
  }

  if (!response.ok) {
    let body: ProblemDetailBody | null = null;
    try {
      body = (await response.json()) as ProblemDetailBody;
    } catch {
      body = null;
    }
    const retryAfter = response.headers?.get?.("Retry-After") ?? null;
    throw mapApiError(response.status, body, retryAfter);
  }

  return (await response.json()) as T;
}
