import { describe, it, expect, afterEach } from "vitest";
import { formatMoney, parseIsoDate, formatDate } from "./format";

describe("formatMoney", () => {
  it.each([
    [0, "USD", "$0.00"],
    [1, "USD", "$0.01"],
    [99, "USD", "$0.99"],
    [100, "USD", "$1.00"],
    [123456, "USD", "$1,234.56"],
    [100000000000, "USD", "$1,000,000,000.00"],
  ])("formats %i cents in %s as %s", (cents, currency, expected) => {
    expect(formatMoney(cents, currency)).toBe(expected);
  });
});

describe("parseIsoDate and formatDate", () => {
  const originalTz = process.env.TZ;

  afterEach(() => {
    if (originalTz === undefined) {
      delete process.env.TZ;
    } else {
      process.env.TZ = originalTz;
    }
  });

  it("parses and formats dates without timezone shift under UTC and Asia/Kolkata", () => {
    const cases: Array<[string, { year: number; month: number; day: number }, string]> = [
      ["2026-01-01", { year: 2026, month: 1, day: 1 }, "Jan 1, 2026"],
      ["2026-01-31", { year: 2026, month: 1, day: 31 }, "Jan 31, 2026"],
      ["2026-02-28", { year: 2026, month: 2, day: 28 }, "Feb 28, 2026"],
      ["2026-04-30", { year: 2026, month: 4, day: 30 }, "Apr 30, 2026"],
      ["2024-02-29", { year: 2024, month: 2, day: 29 }, "Feb 29, 2024"],
    ];

    for (const tz of ["UTC", "Asia/Kolkata"]) {
      process.env.TZ = tz;
      for (const [iso, expectedParts, expectedFormatted] of cases) {
        expect(parseIsoDate(iso)).toEqual(expectedParts);
        expect(formatDate(iso)).toBe(expectedFormatted);
      }
    }
  });
});
