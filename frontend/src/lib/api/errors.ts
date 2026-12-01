export type ProblemType =
  | "limit_exceeded"
  | "stale_version"
  | "app_archived"
  | "version_limit"
  | "party_archived"
  | "record_archived"
  | "request_cancelled"
  | "invalid_state"
  | "storage_full"
  | "already_purged"
  | "already_reversed"
  | "cannot_reverse_reversal"
  | "charge_has_payments"
  | "charge_reversed"
  | "current_document"
  | "idempotency_conflict"
  | "payment_exceeds_outstanding"
  | "dashboard_timeout"
  | "storage_unavailable";

const KNOWN_CONFLICT_TYPES = new Set<string>([
  "limit_exceeded",
  "stale_version",
  "app_archived",
  "version_limit",
  "party_archived",
  "record_archived",
  "request_cancelled",
  "invalid_state",
  "storage_full",
  "already_purged",
  "already_reversed",
  "cannot_reverse_reversal",
  "charge_has_payments",
  "charge_reversed",
  "current_document",
  "idempotency_conflict",
  "payment_exceeds_outstanding",
]);

export interface ProblemDetailBody {
  type?: string;
  title?: string;
  status?: number;
  detail?: string;
  instance?: string;
}

export class AppError extends Error {
  readonly status: number;
  readonly type?: string;
  readonly retryAfterSeconds?: number;

  constructor(
    status: number,
    message: string,
    options?: { type?: string; retryAfterSeconds?: number }
  ) {
    super(message);
    this.name = "AppError";
    this.status = status;
    this.type = options?.type;
    this.retryAfterSeconds = options?.retryAfterSeconds;
  }
}

export const GENERIC_ERROR_MESSAGE = "Something went wrong. Please try again.";
export const WAKING_UP_MESSAGE = "The server is waking up. Please try again.";

export function sanitizeDetail(raw?: string): string {
  if (!raw) return "";
  // Strip ASCII control characters and DEL, trim, and cap at 200 characters
  const cleaned = raw.replace(/[\u0000-\u001F\u007F]/g, "").trim();
  return cleaned.slice(0, 200);
}

function parseRetryAfter(header?: string | null): number {
  if (!header) return 60;
  const parsed = Number.parseInt(header.trim(), 10);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : 60;
}

export function mapApiError(
  status: number,
  body?: ProblemDetailBody | null,
  retryAfterHeader?: string | null
): AppError {
  const rawType = body?.type?.trim();
  const normalizedType =
    rawType && rawType !== "about:blank" ? rawType : undefined;
  const detail = sanitizeDetail(body?.detail);

  // 1. Map by problem+json type first
  if (normalizedType === "dashboard_timeout" || (status === 503 && detail === "dashboard_timeout")) {
    return new AppError(503, "Dashboard is taking too long. Try again.", {
      type: "dashboard_timeout",
    });
  }

  if (normalizedType === "storage_unavailable" || (status === 503 && detail === "storage_unavailable")) {
    return new AppError(503, WAKING_UP_MESSAGE, { type: "storage_unavailable" });
  }

  if (normalizedType === "limit_exceeded") {
    return new AppError(
      status || 409,
      "You have reached the maximum number of apps for this workspace.",
      { type: "limit_exceeded" }
    );
  }

  if (normalizedType && KNOWN_CONFLICT_TYPES.has(normalizedType)) {
    return new AppError(
      status || 409,
      detail || "A conflict occurred. Please refresh and try again.",
      { type: normalizedType }
    );
  }

  // Unknown explicit problem+json type -> generic message
  if (normalizedType) {
    return new AppError(status, GENERIC_ERROR_MESSAGE, { type: normalizedType });
  }

  // 2. Map by HTTP status
  if (status === 0) {
    return new AppError(0, WAKING_UP_MESSAGE);
  }
  if (status === 401) {
    return new AppError(401, "Your session has expired. Please sign in again.");
  }
  if (status === 403) {
    return new AppError(403, "You don't have access to this resource.");
  }
  if (status === 404) {
    return new AppError(404, "Not found.");
  }
  if (status === 409) {
    return new AppError(409, detail || GENERIC_ERROR_MESSAGE);
  }
  if (status === 422) {
    return new AppError(422, detail || "Please check your input and try again.");
  }
  if (status === 429) {
    const retryAfterSeconds = parseRetryAfter(retryAfterHeader);
    return new AppError(
      429,
      `Too many requests. Please wait ${retryAfterSeconds} seconds.`,
      { retryAfterSeconds }
    );
  }
  if (status === 502 || status === 503 || status === 504) {
    return new AppError(status, WAKING_UP_MESSAGE);
  }

  return new AppError(status, GENERIC_ERROR_MESSAGE);
}

export function toAppError(err: unknown): AppError {
  if (err instanceof AppError) {
    return err;
  }
  return new AppError(0, WAKING_UP_MESSAGE);
}
