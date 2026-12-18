"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { Receipt } from "lucide-react";
import {
  createCharge,
  getPartyLedger,
  toAppError,
  type PartyLedger,
} from "@/lib/api";
import { formatDate, formatMoney, parseMoneyToCents } from "@/lib/format";
import { EmptyState } from "@/components/shared/EmptyState";
import { ErrorState } from "@/components/shared/ErrorState";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";

const PAGE_SIZE = 20;

export interface PartyLedgerSectionProps {
  workspaceId: string;
  appId: string;
  partyId: string;
  currency: string;
  mode?: "charges" | "payroll";
}

export function PartyLedgerSection({
  workspaceId,
  appId,
  partyId,
  currency,
  mode = "charges",
}: PartyLedgerSectionProps) {
  const isPayroll = mode === "payroll";
  const [ledger, setLedger] = useState<PartyLedger | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [page, setPage] = useState(0);

  // Add manual charge form
  const [label, setLabel] = useState("");
  const [amountInput, setAmountInput] = useState("");
  const [dueDate, setDueDate] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const idempotencyKeyRef = useRef<string | null>(null);

  const loadLedger = useCallback(async () => {
    if (!workspaceId || !appId || !partyId) return;
    try {
      const res = await getPartyLedger(workspaceId, appId, partyId, {
        page,
        size: PAGE_SIZE,
      });
      setLedger(res);
      setError(null);
    } catch (err) {
      setError(toAppError(err).message);
    } finally {
      setLoading(false);
    }
  }, [workspaceId, appId, partyId, page]);

  const handleRetry = () => {
    setLoading(true);
    setError(null);
    void loadLedger();
  };

  useEffect(() => {
    let active = true;
    async function run() {
      if (active) {
        await loadLedger();
      }
    }
    void run();
    return () => {
      active = false;
    };
  }, [loadLedger]);

  const handleCreateCharge = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitError(null);

    const trimmedLabel = label.trim();
    if (trimmedLabel.length < 1 || trimmedLabel.length > 200) {
      setSubmitError("Charge label must be between 1 and 200 characters.");
      return;
    }

    const amountCents = parseMoneyToCents(amountInput);
    if (amountCents === null || amountCents <= 0) {
      setSubmitError("Enter a valid positive amount (for example 50.00).");
      return;
    }

    const trimmedDate = dueDate.trim();
    if (!/^\d{4}-\d{2}-\d{2}$/.test(trimmedDate)) {
      setSubmitError("Enter a valid due date (YYYY-MM-DD).");
      return;
    }

    if (!idempotencyKeyRef.current) {
      idempotencyKeyRef.current = crypto.randomUUID();
    }

    setSubmitting(true);
    try {
      await createCharge(
        workspaceId,
        appId,
        partyId,
        {
          label: trimmedLabel,
          amountCents,
          dueDate: trimmedDate,
        },
        idempotencyKeyRef.current
      );
      idempotencyKeyRef.current = null;
      setLabel("");
      setAmountInput("");
      setDueDate("");
      await loadLedger();
    } catch (err) {
      setSubmitError(toAppError(err).message);
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return (
      <section className="space-y-4" aria-label="Loading ledger">
        <Skeleton className="h-7 w-32" />
        <Skeleton className="h-24 w-full" />
      </section>
    );
  }

  if (error || !ledger) {
    return (
      <section className="space-y-4">
        <h2 className="text-lg font-semibold text-[#1B1F27]">
          {isPayroll ? "Payroll & Reimbursements" : "Ledger"}
        </h2>
        <ErrorState
          message={error || "Something went wrong. Please try again."}
          onRetry={handleRetry}
        />
      </section>
    );
  }

  const totalPages = Math.max(1, Math.ceil(ledger.total / PAGE_SIZE));

  return (
    <section className="space-y-6 pt-2">
      <h2 className="text-lg font-semibold text-[#1B1F27]">
        {isPayroll ? "Payroll & Reimbursements" : "Ledger"}
      </h2>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-white rounded-lg border border-[#E2E5EA] p-4">
          <p className="text-xs font-medium text-[#5B6472] uppercase">
            {isPayroll ? "Total accrued" : "Total charged"}
          </p>
          <p className="text-xl font-semibold text-[#1B1F27] tabular-nums mt-1">
            {formatMoney(ledger.summary.totalChargedCents, currency)}
          </p>
        </div>
        <div className="bg-white rounded-lg border border-[#E2E5EA] p-4">
          <p className="text-xs font-medium text-[#5B6472] uppercase">
            Total paid
          </p>
          <p className="text-xl font-semibold text-[#1E7A46] tabular-nums mt-1">
            {formatMoney(ledger.summary.totalPaidCents, currency)}
          </p>
        </div>
        <div className="bg-white rounded-lg border border-[#E2E5EA] p-4">
          <p className="text-xs font-medium text-[#5B6472] uppercase">
            Balance
          </p>
          <p className="text-xl font-semibold text-[#1B1F27] tabular-nums mt-1">
            {formatMoney(ledger.summary.balanceCents, currency)}
          </p>
        </div>
      </div>

      <div className="bg-white rounded-lg border border-[#E2E5EA] p-6 space-y-4">
        <h3 className="text-base font-semibold text-[#1B1F27]">
          {isPayroll ? "Add Payroll / Reimbursement" : "Add Charge"}
        </h3>
        {submitError && (
          <Alert variant="destructive" role="alert">
            <AlertDescription>{submitError}</AlertDescription>
          </Alert>
        )}
        <form onSubmit={handleCreateCharge} noValidate className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="space-y-1.5">
              <Label htmlFor="manual-charge-label">
                Label <span className="text-[#B42318]">*</span>
              </Label>
              <Input
                id="manual-charge-label"
                type="text"
                value={label}
                disabled={submitting}
                onChange={(e) => {
                  idempotencyKeyRef.current = null;
                  setLabel(e.target.value);
                }}
                placeholder="e.g. Late fee"
                className="min-h-[44px] h-11"
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="manual-charge-amount">
                Amount <span className="text-[#B42318]">*</span>
              </Label>
              <Input
                id="manual-charge-amount"
                type="text"
                inputMode="decimal"
                placeholder="0.00"
                value={amountInput}
                disabled={submitting}
                onChange={(e) => {
                  idempotencyKeyRef.current = null;
                  setAmountInput(e.target.value);
                }}
                className="min-h-[44px] h-11"
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="manual-charge-due">
                Due date <span className="text-[#B42318]">*</span>
              </Label>
              <Input
                id="manual-charge-due"
                type="date"
                value={dueDate}
                disabled={submitting}
                onChange={(e) => {
                  idempotencyKeyRef.current = null;
                  setDueDate(e.target.value);
                }}
                className="min-h-[44px] h-11"
              />
            </div>
          </div>
          <Button
            type="submit"
            disabled={submitting}
            className="min-h-[44px] h-11 bg-[#2F4BC0] hover:bg-[#253ca0] text-white"
          >
            {submitting ? "Adding..." : "Add charge"}
          </Button>
        </form>
      </div>

      {ledger.items.length === 0 ? (
        <EmptyState
          icon={<Receipt className="h-6 w-6" />}
          message="No ledger entries yet."
        />
      ) : (
        <>
          <div className="bg-white rounded-lg border border-[#E2E5EA] divide-y divide-[#E2E5EA]">
            {ledger.items.map((entry) => {
              const dateStr = entry.paidOn || entry.dueDate;
              const targetChargeId =
                entry.entryType === "CHARGE"
                  ? entry.chargeId ?? entry.id
                  : entry.chargeId;
              return (
                <div
                  key={entry.id}
                  className="px-6 py-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2"
                >
                  <div className="space-y-0.5">
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-medium text-[#5B6472]">
                        {entry.entryType}
                      </span>
                      {targetChargeId ? (
                        <Link
                          href={`/app/w/${workspaceId}/apps/${appId}/charges/${targetChargeId}`}
                          className="text-sm font-medium text-[#2F4BC0] hover:underline"
                        >
                          {entry.label || "View charge"}
                        </Link>
                      ) : (
                        <span className="text-sm font-medium text-[#1B1F27]">
                          {entry.label || entry.entryType}
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-[#5B6472]">
                      {dateStr ? formatDate(dateStr) : "—"}
                      {entry.note ? ` · ${entry.note}` : ""}
                    </p>
                  </div>
                  <span className="text-sm font-semibold text-[#1B1F27] tabular-nums">
                    {formatMoney(entry.amountCents, entry.currency || currency)}
                  </span>
                </div>
              );
            })}
          </div>

          {totalPages > 1 && (
            <div className="flex items-center justify-between pt-2">
              <Button
                type="button"
                variant="outline"
                disabled={page === 0}
                onClick={() => setPage((p) => Math.max(0, p - 1))}
                className="min-h-[44px] h-11"
              >
                Previous
              </Button>
              <span className="text-sm text-[#5B6472]">
                Page {page + 1} of {totalPages}
              </span>
              <Button
                type="button"
                variant="outline"
                disabled={page + 1 >= totalPages}
                onClick={() => setPage((p) => p + 1)}
                className="min-h-[44px] h-11"
              >
                Next
              </Button>
            </div>
          )}
        </>
      )}
    </section>
  );
}
