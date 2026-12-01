import type { components } from "./schema";
import { requestJson } from "./http";

export type EntryItem = components["schemas"]["EntryResponse"] & {
  id: string;
  entryType: string;
  amountCents: number;
  currency: string;
};

export type ChargeItem = Omit<
  components["schemas"]["ChargeResponse"],
  "entries"
> & {
  id: string;
  label: string;
  amountCents: number;
  outstandingCents: number;
  currency: string;
  dueDate: string;
  status: string;
  entries?: EntryItem[];
};

export type PageResponseCharge = Omit<
  components["schemas"]["PageResponseChargeResponse"],
  "items"
> & {
  items: ChargeItem[];
  page: number;
  size: number;
  total: number;
};

export type LedgerSummary = components["schemas"]["LedgerSummaryResponse"] & {
  totalChargedCents: number;
  totalPaidCents: number;
  balanceCents: number;
};

export type PartyLedger = Omit<
  components["schemas"]["PartyLedgerResponse"],
  "items" | "summary"
> & {
  items: EntryItem[];
  summary: LedgerSummary;
  page: number;
  size: number;
  total: number;
};

export type ChargeGenerationResult =
  components["schemas"]["ChargeGenerationResult"] & {
    dryRun: boolean;
    created: number;
    skippedExisting: number;
    skippedInvalid: number;
    skippedLocked: number;
    failed: number;
  };

export interface ListChargesParams {
  status?: string;
  partyId?: string;
  page?: number;
  size?: number;
}

export interface CreateChargeBody {
  label: string;
  amountCents: number;
  dueDate: string;
  scheduleId?: string;
}

export interface RecordPaymentBody {
  amountCents: number;
  paidOn: string;
  note?: string;
}

export interface ReverseEntryBody {
  reason: string;
}

export interface GetPartyLedgerParams {
  page?: number;
  size?: number;
}

function jsonHeaders(idempotencyKey?: string): Record<string, string> {
  const headers: Record<string, string> = {
    "Content-Type": "application/json",
  };
  if (idempotencyKey) {
    headers["Idempotency-Key"] = idempotencyKey;
  }
  return headers;
}

export async function listCharges(
  workspaceId: string,
  appId: string,
  params?: ListChargesParams
): Promise<PageResponseCharge> {
  const search = new URLSearchParams();
  if (params?.status) search.set("status", params.status);
  if (params?.partyId) search.set("partyId", params.partyId);
  if (params?.page !== undefined) search.set("page", String(params.page));
  if (params?.size !== undefined) search.set("size", String(params.size));
  const qs = search.toString();
  const query = qs ? `?${qs}` : "";

  return requestJson<PageResponseCharge>(
    `/api/workspaces/${encodeURIComponent(workspaceId)}/apps/${encodeURIComponent(appId)}/charges${query}`
  );
}

export async function getCharge(
  workspaceId: string,
  appId: string,
  chargeId: string
): Promise<ChargeItem> {
  return requestJson<ChargeItem>(
    `/api/workspaces/${encodeURIComponent(workspaceId)}/apps/${encodeURIComponent(appId)}/charges/${encodeURIComponent(chargeId)}`
  );
}

export async function createCharge(
  workspaceId: string,
  appId: string,
  partyId: string,
  body: CreateChargeBody,
  idempotencyKey?: string
): Promise<EntryItem> {
  return requestJson<EntryItem>(
    `/api/workspaces/${encodeURIComponent(workspaceId)}/apps/${encodeURIComponent(appId)}/parties/${encodeURIComponent(partyId)}/charges`,
    {
      method: "POST",
      headers: jsonHeaders(idempotencyKey),
      body: JSON.stringify(body),
    }
  );
}

export async function recordPayment(
  workspaceId: string,
  appId: string,
  chargeId: string,
  body: RecordPaymentBody,
  idempotencyKey?: string
): Promise<EntryItem> {
  return requestJson<EntryItem>(
    `/api/workspaces/${encodeURIComponent(workspaceId)}/apps/${encodeURIComponent(appId)}/charges/${encodeURIComponent(chargeId)}/payments`,
    {
      method: "POST",
      headers: jsonHeaders(idempotencyKey),
      body: JSON.stringify(body),
    }
  );
}

export async function reverseEntry(
  workspaceId: string,
  appId: string,
  entryId: string,
  body: ReverseEntryBody,
  idempotencyKey?: string
): Promise<EntryItem> {
  return requestJson<EntryItem>(
    `/api/workspaces/${encodeURIComponent(workspaceId)}/apps/${encodeURIComponent(appId)}/ledger/${encodeURIComponent(entryId)}/reverse`,
    {
      method: "POST",
      headers: jsonHeaders(idempotencyKey),
      body: JSON.stringify(body),
    }
  );
}

export async function getPartyLedger(
  workspaceId: string,
  appId: string,
  partyId: string,
  params?: GetPartyLedgerParams
): Promise<PartyLedger> {
  const search = new URLSearchParams();
  if (params?.page !== undefined) search.set("page", String(params.page));
  if (params?.size !== undefined) search.set("size", String(params.size));
  const qs = search.toString();
  const query = qs ? `?${qs}` : "";

  return requestJson<PartyLedger>(
    `/api/workspaces/${encodeURIComponent(workspaceId)}/apps/${encodeURIComponent(appId)}/parties/${encodeURIComponent(partyId)}/ledger${query}`
  );
}

export async function generateCharges(
  workspaceId: string,
  appId: string,
  dryRun: boolean = false
): Promise<ChargeGenerationResult> {
  const query = dryRun ? "?dryRun=true" : "";
  return requestJson<ChargeGenerationResult>(
    `/api/workspaces/${encodeURIComponent(workspaceId)}/apps/${encodeURIComponent(appId)}/charges/generate${query}`,
    {
      method: "POST",
    }
  );
}
