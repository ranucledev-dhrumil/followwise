import { describe, it, expect } from "vitest";
import {
  mapApiError,
  toAppError,
  GENERIC_ERROR_MESSAGE,
  WAKING_UP_MESSAGE,
} from "./errors";

describe("mapApiError", () => {
  it("maps 403 to fixed no-access message without leaking raw server text", () => {
    const err = mapApiError(403, { detail: "internal secret stack trace" });
    expect(err.status).toBe(403);
    expect(err.message).toBe("You don't have access to this resource.");
    expect(err.message).not.toContain("internal secret");
  });

  it("maps 404 to fixed not-found message without leaking raw server text", () => {
    const err = mapApiError(404, { detail: "SQL row 42 missing" });
    expect(err.status).toBe(404);
    expect(err.message).toBe("Not found.");
    expect(err.message).not.toContain("SQL");
  });

  it("maps 409 limit_exceeded to friendly app-limit message", () => {
    const err = mapApiError(409, {
      type: "limit_exceeded",
      detail: "Workspace has reached the maximum number of apps",
    });
    expect(err.status).toBe(409);
    expect(err.type).toBe("limit_exceeded");
    expect(err.message).toBe(
      "You have reached the maximum number of apps for this workspace."
    );
  });

  it.each([
    ["stale_version", "App version has changed"],
    ["app_archived", "Cannot modify an archived app"],
    ["version_limit", "Maximum number of definition versions reached"],
    ["party_archived", "Cannot modify an archived party"],
    ["record_archived", "Cannot modify an archived record"],
    ["request_cancelled", "Cannot modify a cancelled request"],
    ["invalid_state", "Can only approve a request in RECEIVED status"],
    ["storage_full", "Total storage bytes limit exceeded"],
    ["already_purged", "Document is already purged"],
    ["already_reversed", "Charge is already reversed"],
    ["cannot_reverse_reversal", "Cannot reverse a reversal entry"],
    ["charge_has_payments", "Cannot reverse a charge with active payments"],
    ["charge_reversed", "Cannot make payment on reversed charge"],
    ["current_document", "Cannot purge current document"],
    ["idempotency_conflict", "Idempotency key previously used with different parameters"],
    ["payment_exceeds_outstanding", "Payment amount exceeds charge outstanding balance"],
  ])("maps 409 type %s to sanitized server detail", (conflictType, detail) => {
    const err = mapApiError(409, { type: conflictType, detail });
    expect(err.status).toBe(409);
    expect(err.type).toBe(conflictType);
    expect(err.message).toBe(detail);
  });

  it("strips control characters and truncates 409/422 detail to 200 characters", () => {
    const longDetail = "\x00\x07" + "a".repeat(250);
    const err409 = mapApiError(409, { type: "stale_version", detail: longDetail });
    expect(err409.message).toBe("a".repeat(200));

    const err422 = mapApiError(422, { detail: "bad\n\tinput" });
    expect(err422.status).toBe(422);
    expect(err422.message).toBe("badinput");
  });

  it("maps 429 with Retry-After header", () => {
    const err = mapApiError(429, { detail: "busy" }, "12");
    expect(err.status).toBe(429);
    expect(err.retryAfterSeconds).toBe(12);
    expect(err.message).toBe("Too many requests. Please wait 12 seconds.");
  });

  it("maps 503 dashboard_timeout to retry message", () => {
    const err = mapApiError(503, { detail: "dashboard_timeout" });
    expect(err.status).toBe(503);
    expect(err.type).toBe("dashboard_timeout");
    expect(err.message).toBe("Dashboard is taking too long. Try again.");
  });

  it("maps 503 storage_unavailable and generic 503 to waking-up message", () => {
    const storageErr = mapApiError(503, { detail: "storage_unavailable" });
    expect(storageErr.status).toBe(503);
    expect(storageErr.message).toBe(WAKING_UP_MESSAGE);

    const generic503 = mapApiError(503, { detail: "upstream down" });
    expect(generic503.status).toBe(503);
    expect(generic503.message).toBe(WAKING_UP_MESSAGE);
  });

  it("maps network failure to waking-up message", () => {
    const err0 = mapApiError(0);
    expect(err0.status).toBe(0);
    expect(err0.message).toBe(WAKING_UP_MESSAGE);

    const netErr = toAppError(new TypeError("Failed to fetch"));
    expect(netErr.status).toBe(0);
    expect(netErr.message).toBe(WAKING_UP_MESSAGE);
  });

  it("maps unknown status and unknown problem+json type to generic message without raw server text", () => {
    const err500 = mapApiError(500, { detail: "NullPointerException at Foo.java:42" });
    expect(err500.status).toBe(500);
    expect(err500.message).toBe(GENERIC_ERROR_MESSAGE);
    expect(err500.message).not.toContain("NullPointerException");

    const errUnknownType = mapApiError(409, {
      type: "unexpected_internal_code",
      detail: "raw internal reason",
    });
    expect(errUnknownType.message).toBe(GENERIC_ERROR_MESSAGE);
    expect(errUnknownType.message).not.toContain("raw internal reason");
  });
});
