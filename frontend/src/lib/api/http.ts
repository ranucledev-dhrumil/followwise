import { apiFetch } from "@/lib/api";
import { mapApiError, toAppError, type ProblemDetailBody } from "./errors";

async function handleErrorResponse(response: Response): Promise<never> {
  let body: ProblemDetailBody | null = null;
  try {
    body = (await response.json()) as ProblemDetailBody;
  } catch {
    body = null;
  }
  const retryAfter = response.headers?.get?.("Retry-After") ?? null;
  throw mapApiError(response.status, body, retryAfter);
}

export async function requestRaw(
  path: string,
  init?: RequestInit
): Promise<Response> {
  let response: Response;
  try {
    response = await apiFetch(path, init);
  } catch (err) {
    throw toAppError(err);
  }

  if (!response.ok) {
    await handleErrorResponse(response);
  }

  return response;
}

export async function requestJson<T>(
  path: string,
  init?: RequestInit
): Promise<T> {
  const response = await requestRaw(path, init);
  return (await response.json()) as T;
}
