"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { FileText } from "lucide-react";
import {
  listDocumentRequests,
  toAppError,
  type PageResponseDocumentRequest,
} from "@/lib/api";
import { formatDate } from "@/lib/format";
import { DocumentStatusBadge } from "@/components/shared/DocumentStatusBadge";
import { EmptyState } from "@/components/shared/EmptyState";
import { ErrorState } from "@/components/shared/ErrorState";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";

const PAGE_SIZE = 20;

const STATUS_OPTIONS = [
  { value: "", label: "All statuses" },
  { value: "PENDING", label: "Pending" },
  { value: "RECEIVED", label: "Received" },
  { value: "APPROVED", label: "Approved" },
  { value: "REJECTED", label: "Rejected" },
];

export default function DocumentsListPage() {
  const params = useParams<{ workspaceId: string; appId: string }>();
  const workspaceId = params?.workspaceId ?? "";
  const appId = params?.appId ?? "";

  const [data, setData] = useState<PageResponseDocumentRequest | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [status, setStatus] = useState("");
  const [overdue, setOverdue] = useState(false);
  const [expiringWithinDays, setExpiringWithinDays] = useState("");
  const [page, setPage] = useState(0);

  const loadData = useCallback(async () => {
    if (!workspaceId || !appId) return;
    try {
      const res = await listDocumentRequests(workspaceId, appId, {
        status: status || undefined,
        overdue: overdue ? true : undefined,
        expiringWithinDays: expiringWithinDays
          ? Number.parseInt(expiringWithinDays, 10)
          : undefined,
        page,
        size: PAGE_SIZE,
      });
      setData(res);
      setError(null);
    } catch (err) {
      setError(toAppError(err).message);
    } finally {
      setLoading(false);
    }
  }, [workspaceId, appId, status, overdue, expiringWithinDays, page]);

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

  if (loading) {
    return (
      <div className="space-y-4" aria-label="Loading documents">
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
      <div>
        <h1 className="text-2xl font-semibold text-[#1B1F27] tracking-tight">
          Documents
        </h1>
        <p className="text-sm text-[#5B6472]">
          {data.total} {data.total === 1 ? "request" : "requests"}
        </p>
      </div>

      <div className="bg-white p-4 rounded-lg border border-[#E2E5EA] flex flex-col sm:flex-row sm:items-center gap-3 flex-wrap">
        <div className="flex items-center gap-2">
          <label
            htmlFor="doc-status-filter"
            className="text-sm font-medium text-[#1B1F27]"
          >
            Status
          </label>
          <select
            id="doc-status-filter"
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

        <label className="inline-flex items-center gap-2 text-sm text-[#1B1F27] min-h-[44px] px-2 cursor-pointer">
          <input
            type="checkbox"
            checked={overdue}
            onChange={(e) => {
              setPage(0);
              setOverdue(e.target.checked);
            }}
            className="h-4 w-4 rounded border-[#E2E5EA] text-[#2F4BC0]"
          />
          Overdue only
        </label>

        <div className="flex items-center gap-2">
          <label
            htmlFor="doc-expiring-filter"
            className="text-sm font-medium text-[#1B1F27]"
          >
            Expiring
          </label>
          <select
            id="doc-expiring-filter"
            aria-label="Expiring filter"
            value={expiringWithinDays}
            onChange={(e) => {
              setPage(0);
              setExpiringWithinDays(e.target.value);
            }}
            className="min-h-[44px] h-11 rounded-md border border-[#E2E5EA] bg-white px-3 text-sm text-[#1B1F27]"
          >
            <option value="">Any expiry</option>
            <option value="30">Within 30 days</option>
          </select>
        </div>
      </div>

      {data.items.length === 0 ? (
        <EmptyState
          icon={<FileText className="h-6 w-6" />}
          message="No document requests match the current filter."
        />
      ) : (
        <>
          <div className="hidden md:block bg-white rounded-lg border border-[#E2E5EA] overflow-hidden">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-[#F6F7F9] border-b border-[#E2E5EA]">
                  <th className="px-4 py-3 text-xs font-semibold text-[#5B6472] uppercase tracking-wider">
                    Document
                  </th>
                  <th className="px-4 py-3 text-xs font-semibold text-[#5B6472] uppercase tracking-wider">
                    Due date
                  </th>
                  <th className="px-4 py-3 text-xs font-semibold text-[#5B6472] uppercase tracking-wider">
                    Expires on
                  </th>
                  <th className="px-4 py-3 text-xs font-semibold text-[#5B6472] uppercase tracking-wider">
                    Status
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E2E5EA]">
                {data.items.map((req) => (
                  <tr key={req.id} className="hover:bg-[#F6F7F9]/60">
                    <td className="px-4 py-3 text-sm">
                      <Link
                        href={`/app/w/${workspaceId}/apps/${appId}/documents/${req.id}`}
                        className="font-medium text-[#2F4BC0] hover:underline"
                      >
                        {req.label}
                      </Link>
                    </td>
                    <td className="px-4 py-3 text-sm text-[#1B1F27] tabular-nums">
                      {req.dueDate ? formatDate(req.dueDate) : "—"}
                    </td>
                    <td className="px-4 py-3 text-sm text-[#1B1F27] tabular-nums">
                      {req.expiresOn ? formatDate(req.expiresOn) : "—"}
                    </td>
                    <td className="px-4 py-3 text-sm">
                      <DocumentStatusBadge
                        status={req.status}
                        overdue={req.overdue}
                        expired={req.expired}
                      />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="md:hidden space-y-3">
            {data.items.map((req) => (
              <Link
                key={req.id}
                href={`/app/w/${workspaceId}/apps/${appId}/documents/${req.id}`}
                className="block bg-white rounded-lg border border-[#E2E5EA] p-4 space-y-2"
              >
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <span className="font-medium text-[#2F4BC0]">{req.label}</span>
                  <DocumentStatusBadge
                    status={req.status}
                    overdue={req.overdue}
                    expired={req.expired}
                  />
                </div>
                <div className="flex justify-between text-xs text-[#5B6472]">
                  <span>Due: {req.dueDate ? formatDate(req.dueDate) : "—"}</span>
                  <span>
                    Expires: {req.expiresOn ? formatDate(req.expiresOn) : "—"}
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
