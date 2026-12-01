import { describe, it, expect, vi, afterEach } from "vitest";
import { getSupportedTimeZones, isValidTimeZone } from "./timezone";

describe("timezone helpers", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("falls back to safe list when Intl.supportedValuesOf throws", () => {
    vi.spyOn(Intl, "supportedValuesOf").mockImplementation(() => {
      throw new Error("not supported");
    });

    const zones = getSupportedTimeZones();
    expect(zones).toContain("UTC");
    expect(zones).toContain("America/New_York");
  });

  it("validates known and unknown time zones", () => {
    expect(isValidTimeZone("America/New_York")).toBe(true);
    expect(isValidTimeZone("Fake/Zone")).toBe(false);
    expect(isValidTimeZone("")).toBe(false);
  });
});
