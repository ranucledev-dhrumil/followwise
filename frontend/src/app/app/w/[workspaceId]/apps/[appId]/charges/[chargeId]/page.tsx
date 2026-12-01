"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { ArrowLeft, RotateCcw } from "lucide-react";
import {
  getCharge,
  recordPayment,
  reverseEntry,
  toAppError,
  type ChargeItem,
  type EntryItem,
} from "@/lib/api";
import { formatDate, formatMoney, parseMoneyToCents } from "@/lib/format";
import { ChargeStatusBadge } from "../page";
import { ErrorState } from "@/components/shared/ErrorState";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";

export default function ChargeDetailPage() {
  const params = useParams<{
    workspaceId: string;
    appId: string;
    chargeId: string;
  }>();
  const workspaceId = params?.workspaceId ?? "";
  const appId = params?.appId ?? "";
  const chargeId = params?.chargeId ?? "";

  const [charge, setCharge] = useState<ChargeItem | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notFound, setNotFound] = useState(false);

  // Payment form state
  const [payAmount, setPayAmount] = useState("");
  const [paidOn, setPaidOn] = useState("");
  const [payNote, setPayNote] = useState("");
  const [paySubmitting, setPaySubmitting] = useState(false);
  const [payError, setPayError] = useState<string | null>(null);
  const payIdempotencyKeyRef = useRef<string | null>(null);

  // Reverse entry state
  const [reversingEntryId, setReversingEntryId] = useState<string | null>(null);
  const [reverseReason, setReverseReason] = useState("");
  const [reverseSubmitting, setReverseSubmitting] = useState(false);
  const [reverseError, setReverseError] = useState<string | null>(null);
  const reverseIdempotencyKeyRef = useRef<string | null>(null);

  const loadCharge = useCallback(async () => {
    if (!workspaceId || !appId || !chargeId) return;
    try {
      const res = await getCharge(workspaceId, appId, chargeId);
      setCharge(res);
      setError(null);
      setNotFound(false);
    } catch (err) {
      const appErr = toAppError(err);
      if (appErr.status === 404) {
        setNotFound(true);
      } else {
        setError(appErr.message);
      }
    } finally {
      setLoading(false);
    }
  }, [workspaceId, appId, chargeId]);

  const handleRetry = () => {
    setLoading(true);
    setError(null);
    setNotFound(false);
    void loadCharge();
  };

  useEffect(() => {
    let active = true;
    async function run() {
      if (active) {
        await loadCharge();
      }
    }
    void run();
    return () => {
      active = false;
    };
  }, [loadCharge]);

  const handleRecordPayment = async (e: React.FormEvent) => {
    e.preventDefault();
    setPayError(null);

    const amountCents = parseMoneyToCents(payAmount);
    if (amountCents === null || amountCents <= 0) {
      setPayError("Enter a valid positive amount (for example 100.00).");
      return;
    }

    const trimmedDate = paidOn.trim();
    if (!/^\d{4}-\d{2}-\d{2}$/.test(trimmedDate)) {
      setPayError("Enter a valid payment date (YYYY-MM-DD).");
      return;
    }

    if (!payIdempotencyKeyRef.current) {
      payIdempotencyKeyRef.current = crypto.randomUUID();
    }

    setPaySubmitting(true);
    try {
      await recordPayment(
        workspaceId,
        appId,
        chargeId,
        {
          amountCents,
          paidOn: trimmedDate,
          note: payNote.trim() || undefined,
        },
        payIdempotencyKeyRef.current
      );
      payIdempotencyKeyRef.current = null;
      setPayAmount("");
      setPaidOn("");
      setPayNote("");
      await loadCharge();
    } catch (err) {
      setPayError(toAppError(err).message);
    } finally {
      setPaySubmitting(false);
    }
  };

  const handleReverseSubmit = async (e: React.FormEvent, entryId: string) => {
    e.preventDefault();
    setReverseError(null);

    const trimmedReason = reverseReason.trim();
    if (trimmedReason.length < 1 || trimmedReason.length > 200) {
      setReverseError("Reason must be between 1 and 200 characters.");
      return;
    }

    if (!reverseIdempotencyKeyRef.current) {
      reverseIdempotencyKeyRef.current = crypto.randomUUID();
    }

    setReverseSubmitting(true);
    try {
      await reverseEntry(
        workspaceId,
        appId,
        entryId,
        { reason: trimmedReason },
        reverseIdempotencyKeyRef.current
      );
      reverseIdempotencyKeyRef.current = null;
      setReversingEntryId(null);
      setReverseReason("");
      await loadCharge();
    } catch (err) {
      setReverseError(toAppError(err).message);
    } finally {
      setReverseSubmitting(false);
    }
  };

  if (loading) {
    return (
      <div className="space-y-4" aria-label="Loading charge">
        <Skeleton className="h-8 w-56" />
        <Skeleton className="h-40 w-full" />
      </div>
    );
  }

  if (notFound) {
    return <ErrorState title="Not found" message="Not found." />;
  }

  if (error || !charge) {
    return (
      <ErrorState
        message={error || "Something went wrong. Please try again."}
        onRetry={handleRetry}
      />
    );
  }

  const entries: EntryItem[] = charge.entries ?? [];
  const reversedIds = new Set(
    entries
      .filter((e) => e.entryType === "REVERSAL" && e.reversesEntryId)
      .map((e) => e.reversesEntryId as string)
  );
  const canRecordPayment =
    charge.outstandingCents > 0 && charge.status.toUpperCase() !== "REVERSED";

  return (
    <div className="max-w-3xl space-y-6">
      <div>
        <Link
          href={`/app/w/${workspaceId}/apps/${appId}/charges`}
          className="inline-flex items-center text-sm text-[#5B6472] hover:text-[#2F4BC0] mb-2"
        >
          <ArrowLeft className="h-4 w-4 mr-1" />
          Back to Charges
        </Link>
        <div className="flex items-center gap-3 flex-wrap">
          <h1 className="text-2xl font-semibold text-[#1B1F27] tracking-tight">
            {charge.label}
          </h1>
          <ChargeStatusBadge status={charge.status} />
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-white rounded-lg border border-[#E2E5EA] p-4">
          <p className="text-xs font-medium text-[#5B6472] uppercase">Amount</p>
          <p className="text-xl font-semibold text-[#1B1F27] tabular-nums mt-1">
            {formatMoney(charge.amountCents, charge.currency)}
          </p>
        </div>
        <div className="bg-white rounded-lg border border-[#E2E5EA] p-4">
          <p className="text-xs font-medium text-[#5B6472] uppercase">
            Outstanding
          </p>
          <p className="text-xl font-semibold text-[#1B1F27] tabular-nums mt-1">
            {formatMoney(charge.outstandingCents, charge.currency)}
          </p>
        </div>
        <div className="bg-white rounded-lg border border-[#E2E5EA] p-4">
          <p className="text-xs font-medium text-[#5B6472] uppercase">
            Due date
          </p>
          <p className="text-xl font-semibold text-[#1B1F27] tabular-nums mt-1">
            {charge.dueDate ? formatDate(charge.dueDate) : "—"}
          </p>
        </div>
      </div>

      {canRecordPayment && (
        <div className="bg-white rounded-lg border border-[#E2E5EA] p-6 space-y-4">
          <h2 className="text-lg font-semibold text-[#1B1F27]">
            Record Payment
          </h2>
          {payError && (
            <Alert variant="destructive" role="alert">
              <AlertDescription>{payError}</AlertDescription>
            </Alert>
          )}
          <form onSubmit={handleRecordPayment} noValidate className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <Label htmlFor="payment-amount">
                  Amount <span className="text-[#B42318]">*</span>
                </Label>
                <Input
                  id="payment-amount"
                  type="text"
                  inputMode="decimal"
                  placeholder="0.00"
                  value={payAmount}
                  disabled={paySubmitting}
                  onChange={(e) => {
                    payIdempotencyKeyRef.current = null;
                    setPayAmount(e.target.value);
                  }}
                  className="min-h-[44px] h-11"
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="payment-date">
                  Paid on <span className="text-[#B42318]">*</span>
                </Label>
                <Input
                  id="payment-date"
                  type="date"
                  value={paidOn}
                  disabled={paySubmitting}
                  onChange={(e) => {
                    payIdempotencyKeyRef.current = null;
                    setPaidOn(e.target.value);
                  }}
                  className="min-h-[44px] h-11"
                />
              </div>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="payment-note">Note (optional)</Label>
              <Input
                id="payment-note"
                type="text"
                value={payNote}
                disabled={paySubmitting}
                onChange={(e) => {
                  payIdempotencyKeyRef.current = null;
                  setPayNote(e.target.value);
                }}
                className="min-h-[44px] h-11"
              />
            </div>
            <Button
              type="submit"
              disabled={paySubmitting}
              className="min-h-[44px] h-11 bg-[#2F4BC0] hover:bg-[#253ca0] text-white"
            >
              {paySubmitting ? "Recording..." : "Record payment"}
            </Button>
          </form>
        </div>
      )}

      <div className="bg-white rounded-lg border border-[#E2E5EA] overflow-hidden">
        <div className="px-6 py-4 border-b border-[#E2E5EA]">
          <h2 className="text-lg font-semibold text-[#1B1F27]">
            Ledger entries
          </h2>
        </div>

        {entries.length === 0 ? (
          <p className="px-6 py-4 text-sm text-[#5B6472]">No entries yet.</p>
        ) : (
          <div className="divide-y divide-[#E2E5EA]">
            {entries.map((entry) => {
              const isReversed = reversedIds.has(entry.id);
              const canReverse =
                (entry.entryType === "CHARGE" ||
                  entry.entryType === "PAYMENT") &&
                !isReversed;
              const dateStr = entry.paidOn || entry.dueDate;

              return (
                <div key={entry.id} className="px-6 py-4 space-y-3">
                  <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
                    <div className="space-y-0.5">
                      <div className="flex items-center gap-2">
                        <span className="text-sm font-medium text-[#1B1F27]">
                          {entry.entryType}
                        </span>
                        {isReversed && (
                          <span className="text-xs text-[#5B6472]">
                            (Reversed)
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-[#5B6472]">
                        {dateStr ? formatDate(dateStr) : "—"}
                        {entry.note ? ` · ${entry.note}` : ""}
                        {entry.reversesEntryId
                          ? ` · Reverses ${entry.reversesEntryId}`
                          : ""}
                      </p>
                    </div>

                    <div className="flex items-center gap-3">
                      <span className="text-sm font-semibold text-[#1B1F27] tabular-nums">
                        {formatMoney(entry.amountCents, entry.currency)}
                      </span>
                      {canReverse && reversingEntryId !== entry.id && (
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          onClick={() => {
                            reverseIdempotencyKeyRef.current = null;
                            setReverseError(null);
                            setReverseReason("");
                            setReversingEntryId(entry.id);
                          }}
                          className="min-h-[44px] h-11"
                        >
                          <RotateCcw className="h-3.5 w-3.5 mr-1" />
                          Reverse
                        </Button>
                      )}
                    </div>
                  </div>

                  {reversingEntryId === entry.id && (
                    <form
                      onSubmit={(e) => void handleReverseSubmit(e, entry.id)}
                      className="bg-[#F6F7F9] p-4 rounded-md border border-[#E2E5EA] space-y-3"
                    >
                      {reverseError && (
                        <Alert variant="destructive" role="alert">
                          <AlertDescription>{reverseError}</AlertDescription>
                        </Alert>
                      )}
                      <div className="space-y-1.5">
                        <Label htmlFor={`reverse-reason-${entry.id}`}>
                          Reason for reversal{" "}
                          <span className="text-[#B42318]">*</span>
                        </Label>
                        <Input
                          id={`reverse-reason-${entry.id}`}
                          type="text"
                          value={reverseReason}
                          disabled={reverseSubmitting}
                          onChange={(e) => {
                            reverseIdempotencyKeyRef.current = null;
                            setReverseReason(e.target.value);
                          }}
                          placeholder="Explain why this entry is being reversed"
                          className="min-h-[44px] h-11 bg-white"
                        />
                      </div>
                      <div className="flex items-center gap-2">
                        <Button
                          type="submit"
                          disabled={reverseSubmitting}
                          className="min-h-[44px] h-11 bg-[#B42318] hover:bg-[#911c13] text-white"
                        >
                          {reverseSubmitting
                            ? "Reversing..."
                            : "Confirm reversal"}
                        </Button>
                        <Button
                          type="button"
                          variant="ghost"
                          disabled={reverseSubmitting}
                          onClick={() => {
                            setReversingEntryId(null);
                            setReverseError(null);
                          }}
                          className="min-h-[44px] h-11"
                        >
                          Cancel
                        </Button>
                      </div>
                    </form>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
