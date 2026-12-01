export function formatMoney(cents: number, currency: string = "USD"): string {
  const safeCurrency = currency && currency.trim() ? currency.trim() : "USD";
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: safeCurrency,
  }).format(cents / 100);
}

export interface IsoDateParts {
  year: number;
  month: number;
  day: number;
}

export function parseIsoDate(iso: string): IsoDateParts {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso.trim());
  if (!match) {
    throw new Error(`Invalid ISO date string: ${iso}`);
  }
  const year = Number.parseInt(match[1], 10);
  const month = Number.parseInt(match[2], 10);
  const day = Number.parseInt(match[3], 10);
  if (month < 1 || month > 12 || day < 1 || day > 31) {
    throw new Error(`Invalid ISO date components: ${iso}`);
  }
  return { year, month, day };
}

export function formatDate(iso: string): string {
  const { year, month, day } = parseIsoDate(iso);
  const utcDate = new Date(Date.UTC(year, month - 1, day));
  return new Intl.DateTimeFormat("en-US", {
    timeZone: "UTC",
    year: "numeric",
    month: "short",
    day: "numeric",
  }).format(utcDate);
}

export function parseMoneyToCents(input: string): number | null {
  const trimmed = input.trim();
  const match = /^(\d+)(?:\.(\d{1,2}))?$/.exec(trimmed);
  if (!match) {
    return null;
  }
  const whole = Number.parseInt(match[1], 10);
  const fracStr = (match[2] ?? "").padEnd(2, "0");
  const frac = Number.parseInt(fracStr, 10);
  const total = whole * 100 + frac;
  if (!Number.isSafeInteger(total) || total < 0) {
    return null;
  }
  return total;
}

export function formatCentsForInput(cents: number): string {
  const safe = Number.isFinite(cents) ? Math.trunc(cents) : 0;
  const abs = Math.abs(safe);
  const whole = Math.floor(abs / 100);
  const frac = String(abs % 100).padStart(2, "0");
  return safe < 0 ? `-${whole}.${frac}` : `${whole}.${frac}`;
}
