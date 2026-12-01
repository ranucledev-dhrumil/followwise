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
      <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 border border-emerald-200 px-2.5 py-0.5 text-xs font-medium text-[#1E7A46]">
        <CheckCircle2 className="h-3.5 w-3.5" />
        Paid
      </span>
    );
  }
  if (norm === "OVERDUE") {
    return (
      <span className="inline-flex items-center gap-1 rounded-full bg-rose-50 border border-rose-200 px-2.5 py-0.5 text-xs font-medium text-[#B42318]">
        <AlertCircle className="h-3.5 w-3.5" />
        Overdue
      </span>
    );
  }
  if (norm === "REVERSED") {
    return (
      <span className="inline-flex items-center gap-1 rounded-full bg-[#F6F7F9] border border-[#E2E5EA] px-2.5 py-0.5 text-xs font-medium text-[#5B6472]">
        <RotateCcw className="h-3.5 w-3.5" />
        Reversed
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1 rounded-full bg-blue-50 border border-blue-200 px-2.5 py-0.5 text-xs font-medium text-[#2F4BC0]">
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
          <h1 className="text-2xl font-semibold text-[#1B1F27] tracking-tight">
            Charges
          </h1>
          <p className="text-sm text-[#5B6472]">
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
              className="min-h-[44px] h-11 bg-[#2F4BC0] hover:bg-[#253ca0] text-white"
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
          className="bg-white rounded-lg border border-[#E2E5EA] p-4 space-y-1"
          role="status"
        >
          <p className="text-sm font-medium text-[#1B1F27]">
            {genResult.dryRun
              ? "Dry run preview complete"
              : "Charge generation complete"}
          </p>
          <p className="text-sm text-[#5B6472]">
            Created: {genResult.created} · Skipped existing:{" "}
            {genResult.skippedExisting} · Skipped invalid:{" "}
            {genResult.skippedInvalid} · Skipped locked:{" "}
            {genResult.skippedLocked} · Failed: {genResult.failed}
          </p>
        </div>
      )}

      <div className="bg-white p-4 rounded-lg border border-[#E2E5EA] flex items-center gap-3">
        <label
          htmlFor="charge-status-filter"
          className="text-sm font-medium text-[#1B1F27]"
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
          className="min-h-[44px] h-11 rounded-md border border-[#E2E5EA] bg-white px-3 text-sm text-[#1B1F27]"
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
          <div className="hidden md:block bg-white rounded-lg border border-[#E2E5EA] overflow-hidden">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-[#F6F7F9] border-b border-[#E2E5EA]">
                  <th className="px-4 py-3 text-xs font-semibold text-[#5B6472] uppercase tracking-wider">
                    Charge
                  </th>
                  <th className="px-4 py-3 text-xs font-semibold text-[#5B6472] uppercase tracking-wider">
                    Due date
                  </th>
                  <th className="px-4 py-3 text-xs font-semibold text-[#5B6472] uppercase tracking-wider">
                    Amount
                  </th>
                  <th className="px-4 py-3 text-xs font-semibold text-[#5B6472] uppercase tracking-wider">
                    Outstanding
                  </th>
                  <th className="px-4 py-3 text-xs font-semibold text-[#5B6472] uppercase tracking-wider">
                    Status
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E2E5EA]">
                {data.items.map((charge) => (
                  <tr key={charge.id} className="hover:bg-[#F6F7F9]/60">
                    <td className="px-4 py-3 text-sm">
                      <Link
                        href={`/app/w/${workspaceId}/apps/${appId}/charges/${charge.id}`}
                        className="font-medium text-[#2F4BC0] hover:underline"
                      >
                        {charge.label}
                      </Link>
                    </td>
                    <td className="px-4 py-3 text-sm text-[#1B1F27] tabular-nums">
                      {charge.dueDate ? formatDate(charge.dueDate) : "—"}
                    </td>
                    <td className="px-4 py-3 text-sm text-[#1B1F27] tabular-nums">
                      {formatMoney(charge.amountCents, charge.currency)}
                    </td>
                    <td className="px-4 py-3 text-sm text-[#1B1F27] tabular-nums">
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
                className="block bg-white rounded-lg border border-[#E2E5EA] p-4 space-y-2"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-medium text-[#2F4BC0]">
                    {charge.label}
                  </span>
                  <ChargeStatusBadge status={charge.status} />
                </div>
                <div className="flex justify-between text-sm text-[#5B6472]">
                  <span>
                    Due {charge.dueDate ? formatDate(charge.dueDate) : "—"}
                  </span>
                  <span className="text-[#1B1F27] tabular-nums">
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
    </div>
  );
}
