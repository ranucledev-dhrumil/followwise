"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import {
  AlertCircle,
  CheckCircle2,
  Clock,
  Play,
  Receipt,
  RotateCcw,
} from "lucide-react";
import {
  generateCharges,
  getMe,
  listCharges,
  toAppError,
  type ChargeGenerationResult,
  type PageResponseCharge,
} from "@/lib/api";
import { formatDate, formatMoney } from "@/lib/format";
import { EmptyState } from "@/components/shared/EmptyState";
import { ErrorState } from "@/components/shared/ErrorState";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";

const PAGE_SIZE = 20;

const STATUS_OPTIONS = [
  { value: "all", label: "All statuses" },
  { value: "open", label: "Open" },
  { value: "overdue", label: "Overdue" },
  { value: "paid", label: "Paid" },
  { value: "reversed", label: "Reversed" },
];

export function ChargeStatusBadge({ status }: { status: string }) {
  const norm = status.toUpperCase();
  if (norm === "PAID") {
    return (
      <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 border border-emerald-200 px-2.5 py-0.5 text-xs font-medium text-[#1E7A46] dark:text-emerald-400 dark:bg-emerald-500/15 dark:border-emerald-500/30 dark:text-emerald-300">
        <CheckCircle2 className="h-3.5 w-3.5" />
        Paid
      </span>
    );
  }
  if (norm === "OVERDUE") {
    return (
      <span className="inline-flex items-center gap-1 rounded-full bg-rose-50 border border-rose-200 px-2.5 py-0.5 text-xs font-medium text-destructive dark:bg-rose-500/15 dark:border-rose-500/30 dark:text-rose-300">
        <AlertCircle className="h-3.5 w-3.5" />
        Overdue
      </span>
    );
  }
  if (norm === "REVERSED") {
    return (
      <span className="inline-flex items-center gap-1 rounded-full bg-surface border border-subtle px-2.5 py-0.5 text-xs font-medium text-ink-muted">
        <RotateCcw className="h-3.5 w-3.5" />
        Reversed
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1 rounded-full bg-indigo-50 border border-indigo-200 px-2.5 py-0.5 text-xs font-medium text-primary dark:bg-indigo-500/15 dark:border-indigo-500/30 dark:text-indigo-300">
      <Clock className="h-3.5 w-3.5" />
      Open
    </span>
  );
}

export default function ChargesListPage() {
  const params = useParams<{ workspaceId: string; appId: string }>();
  const workspaceId = params?.workspaceId ?? "";
  const appId = params?.appId ?? "";

  const [data, setData] = useState<PageResponseCharge | null>(null);
  const [isOwner, setIsOwner] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [status, setStatus] = useState("all");
  const [page, setPage] = useState(0);

  const [generating, setGenerating] = useState(false);
  const [genResult, setGenResult] = useState<ChargeGenerationResult | null>(
    null
  );
  const [genError, setGenError] = useState<string | null>(null);

  const loadData = useCallback(async () => {
    if (!workspaceId || !appId) return;
    try {
      const [chargesRes, meRes] = await Promise.all([
        listCharges(workspaceId, appId, {
          status: status === "all" ? undefined : status,
          page,
          size: PAGE_SIZE,
        }),
        getMe().catch(() => null),
      ]);
      const ws = meRes?.workspaces?.find((w) => w.workspaceId === workspaceId);
      setIsOwner(ws?.role === "OWNER");
      setData(chargesRes);
      setError(null);
    } catch (err) {
      setError(toAppError(err).message);
    } finally {
      setLoading(false);
    }
  }, [workspaceId, appId, status, page]);

  const handleRetry = () => {
    setLoading(true);
    setError(null);
    void loadData();
  };

  useEffect(() => {
    let active = true;
    async function run() {
      if (active) {
        await loadData();
      }
    }
    void run();
    return () => {
      active = false;
    };
  }, [loadData]);

  const handleGenerate = async (dryRun: boolean) => {
    setGenerating(true);
    setGenError(null);
    try {
      const result = await generateCharges(workspaceId, appId, dryRun);
      setGenResult(result);
      if (!dryRun) {
        await loadData();
      }
    } catch (err) {
      setGenError(toAppError(err).message);
    } finally {
      setGenerating(false);
    }
  };

  if (loading) {
    return (
      <div className="space-y-4" aria-label="Loading charges">
        <Skeleton className="h-8 w-40" />
        <Skeleton className="h-11 w-full" />
        <Skeleton className="h-48 w-full" />
      </div>
    );
  }

  if (error || !data) {
    return (
      <ErrorState
        message={error || "Something went wrong. Please try again."}
        onRetry={handleRetry}
      />
    );
  }

  const totalPages = Math.max(1, Math.ceil(data.total / PAGE_SIZE));

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold text-ink tracking-tight">
            Charges
          </h1>
          <p className="text-sm text-ink-muted">
            {data.total} {data.total === 1 ? "charge" : "charges"}
          </p>
        </div>

        {isOwner && (
          <div className="flex flex-wrap items-center gap-2">
            <Button
              type="button"
              variant="outline"
              disabled={generating}
              onClick={() => void handleGenerate(true)}
              className="min-h-[44px] h-11"
            >
              Preview generation (Dry run)
            </Button>
            <Button
              type="button"
              disabled={generating}
              onClick={() => void handleGenerate(false)}
              className="min-h-[44px] h-11 bg-primary hover:bg-indigo-hover text-primary-foreground"
            >
              <Play className="h-4 w-4 mr-1.5" />
              {generating ? "Generating..." : "Generate charges"}
            </Button>
          </div>
        )}
      </div>

      {genError && (
        <Alert variant="destructive" role="alert">
          <AlertDescription>{genError}</AlertDescription>
        </Alert>
      )}

      {genResult && (
        <div
          className="bg-card rounded-lg border border-subtle p-4 space-y-1"
          role="status"
        >
          <p className="text-sm font-medium text-ink">
            {genResult.dryRun
              ? "Dry run preview complete"
              : "Charge generation complete"}
          </p>
          <p className="text-sm text-ink-muted">
            Created: {genResult.created} · Skipped existing:{" "}
            {genResult.skippedExisting} · Skipped invalid:{" "}
            {genResult.skippedInvalid} · Skipped locked:{" "}
            {genResult.skippedLocked} · Failed: {genResult.failed}
          </p>
        </div>
      )}

      <div className="bg-card p-4 rounded-lg border border-subtle flex items-center gap-3">
        <label
          htmlFor="charge-status-filter"
          className="text-sm font-medium text-ink"
        >
          Status
        </label>
        <select
          id="charge-status-filter"
          aria-label="Status filter"
          value={status}
          onChange={(e) => {
            setPage(0);
            setStatus(e.target.value);
          }}
          className="min-h-[44px] h-11 rounded-md border border-subtle bg-card px-3 text-sm text-ink"
        >
          {STATUS_OPTIONS.map((opt) => (
            <option key={opt.value} value={opt.value}>
              {opt.label}
            </option>
          ))}
        </select>
      </div>

      {data.items.length === 0 ? (
        <EmptyState
          icon={<Receipt className="h-6 w-6" />}
          message="No charges match the current filter."
        />
      ) : (
        <>
          <div className="hidden md:block bg-card rounded-lg border border-subtle overflow-hidden">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-surface border-b border-subtle">
                  <th className="px-4 py-3 text-xs font-semibold text-ink-muted uppercase tracking-wider">
                    Charge
                  </th>
                  <th className="px-4 py-3 text-xs font-semibold text-ink-muted uppercase tracking-wider">
                    Due date
                  </th>
                  <th className="px-4 py-3 text-xs font-semibold text-ink-muted uppercase tracking-wider">
                    Amount
                  </th>
                  <th className="px-4 py-3 text-xs font-semibold text-ink-muted uppercase tracking-wider">
                    Outstanding
                  </th>
                  <th className="px-4 py-3 text-xs font-semibold text-ink-muted uppercase tracking-wider">
                    Status
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-subtle">
                {data.items.map((charge) => (
                  <tr key={charge.id} className="hover:bg-surface/60">
                    <td className="px-4 py-3 text-sm">
                      <Link
                        href={`/app/w/${workspaceId}/apps/${appId}/charges/${charge.id}`}
                        className="font-medium text-primary hover:underline"
                      >
                        {charge.label}
                      </Link>
                    </td>
                    <td className="px-4 py-3 text-sm text-ink tabular-nums">
                      {charge.dueDate ? formatDate(charge.dueDate) : "—"}
                    </td>
                    <td className="px-4 py-3 text-sm text-ink tabular-nums">
                      {formatMoney(charge.amountCents, charge.currency)}
                    </td>
                    <td className="px-4 py-3 text-sm text-ink tabular-nums">
                      {formatMoney(charge.outstandingCents, charge.currency)}
                    </td>
                    <td className="px-4 py-3 text-sm">
                      <ChargeStatusBadge status={charge.status} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="md:hidden space-y-3">
            {data.items.map((charge) => (
              <Link
                key={charge.id}
                href={`/app/w/${workspaceId}/apps/${appId}/charges/${charge.id}`}
                className="block bg-card rounded-lg border border-subtle p-4 space-y-2"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-medium text-primary">
                    {charge.label}
                  </span>
                  <ChargeStatusBadge status={charge.status} />
                </div>
                <div className="flex justify-between text-sm text-ink-muted">
                  <span>
                    Due {charge.dueDate ? formatDate(charge.dueDate) : "—"}
                  </span>
                  <span className="text-ink tabular-nums">
                    {formatMoney(charge.outstandingCents, charge.currency)} /{" "}
                    {formatMoney(charge.amountCents, charge.currency)}
                  </span>
                </div>
              </Link>
            ))}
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
              <span className="text-sm text-ink-muted">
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
    </div>
  );
}
