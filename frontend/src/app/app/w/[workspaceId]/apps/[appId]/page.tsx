"use client";

import React, { Component, useEffect, useState, useCallback } from "react";
import { useParams } from "next/navigation";
import {
  getDashboard,
  toAppError,
  type DashboardResponse,
  type WidgetResult,
} from "@/lib/api";
import { formatDate, formatMoney, parseIsoDate } from "@/lib/format";
import { Skeleton } from "@/components/ui/skeleton";
import { AppOnboardingCard } from "@/components/shared/AppOnboardingCard";
import { ErrorState } from "@/components/shared/ErrorState";

export function buildMonthOptions(todayIso: string): string[] {
  const { year, month } = parseIsoDate(todayIso);
  const base = year * 12 + (month - 1);
  const options: string[] = [];
  for (let offset = -24; offset <= 24; offset++) {
    const total = base + offset;
    const y = Math.floor(total / 12);
    const m = (total % 12) + 1;
    options.push(`${y}-${String(m).padStart(2, "0")}`);
  }
  return options;
}

function formatGeneratedAt(isoInstant: string): string {
  try {
    const d = new Date(isoInstant);
    if (Number.isNaN(d.getTime())) return isoInstant;
    return new Intl.DateTimeFormat("en-US", {
      dateStyle: "medium",
      timeStyle: "short",
    }).format(d);
  } catch {
    return isoInstant;
  }
}

interface WidgetErrorBoundaryProps {
  label: string;
  children: React.ReactNode;
}

class WidgetErrorBoundary extends Component<
  WidgetErrorBoundaryProps,
  { hasError: boolean }
> {
  constructor(props: WidgetErrorBoundaryProps) {
    super(props);
    this.state = { hasError: false };
  }

  static getDerivedStateFromError(): { hasError: boolean } {
    return { hasError: true };
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="bg-card rounded-xl border border-subtle p-5">
          <h2 className="text-sm font-semibold text-ink">
            {this.props.label}
          </h2>
          <p className="text-sm text-ink-muted mt-2">Widget unavailable</p>
        </div>
      );
    }
    return this.props.children;
  }
}

function WidgetCard({ widget }: { widget: WidgetResult }) {
  if (widget.status === "UNAVAILABLE") {
    return (
      <div className="bg-card rounded-xl border border-subtle p-5">
        <h2 className="text-sm font-semibold text-ink">{widget.label}</h2>
        <p className="text-sm text-ink-muted mt-2">
          Unavailable: {widget.reason || "No data available"}
        </p>
      </div>
    );
  }

  const data = (widget.data ?? {}) as Record<string, unknown>;

  switch (widget.type) {
    case "count_overdue_charges":
    case "count_overdue_docs": {
      const count = Number(data.count ?? 0);
      return (
        <div className="bg-card rounded-xl border border-subtle p-5">
          <h2 className="text-sm font-medium text-ink-muted">{widget.label}</h2>
          <p className="text-3xl font-semibold text-ink tabular-nums mt-2">{count}</p>
        </div>
      );
    }

    case "sum_overdue_charges":
    case "sum_expected_period":
    case "sum_collected_period": {
      const cents = Number(data.cents ?? 0);
      const currency = String(data.currency ?? "USD");
      return (
        <div className="bg-card rounded-xl border border-subtle p-5">
          <h2 className="text-sm font-medium text-ink-muted">{widget.label}</h2>
          <p className="text-3xl font-semibold text-ink tabular-nums mt-2">
            {formatMoney(cents, currency)}
          </p>
        </div>
      );
    }

    case "list_overdue_parties": {
      const items = Array.isArray(data.items)
        ? (data.items as Array<Record<string, unknown>>).slice(0, 20)
        : [];
      const totalCount = Number(data.totalCount ?? items.length);
      return (
        <div className="bg-card rounded-xl border border-subtle p-5 space-y-3 md:col-span-2">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold text-ink">
              {widget.label}
            </h2>
            <span className="text-xs text-ink-muted">
              Showing {items.length} of {totalCount}
            </span>
          </div>
          {items.length === 0 ? (
            <p className="text-sm text-ink-muted">No items.</p>
          ) : (
            <ul className="divide-y divide-subtle">
              {items.map((item, idx) => (
                <li
                  key={String(item.partyId ?? idx)}
                  className="py-2.5 flex items-center justify-between gap-4 text-sm tabular-nums"
                >
                  <span className="font-medium text-ink">
                    {String(item.displayName ?? "")}
                  </span>
                  <span className="text-ink-muted">
                    {formatMoney(Number(item.overdueCents ?? 0), "USD")} ·{" "}
                    {item.oldestDueDate
                      ? formatDate(String(item.oldestDueDate))
                      : "—"}{" "}
                    · {Number(item.overdueChargeCount ?? 0)} charges
                  </span>
                </li>
              ))}
            </ul>
          )}
        </div>
      );
    }

    case "list_expiring_leases": {
      const items = Array.isArray(data.items)
        ? (data.items as Array<Record<string, unknown>>).slice(0, 20)
        : [];
      const totalCount = Number(data.totalCount ?? items.length);
      return (
        <div className="bg-card rounded-xl border border-subtle p-5 space-y-3 md:col-span-2">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold text-ink">
              {widget.label}
            </h2>
            <span className="text-xs text-ink-muted">
              Showing {items.length} of {totalCount}
            </span>
          </div>
          {items.length === 0 ? (
            <p className="text-sm text-ink-muted">No items.</p>
          ) : (
            <ul className="divide-y divide-subtle">
              {items.map((item, idx) => (
                <li
                  key={String(item.partyId ?? idx)}
                  className="py-2.5 flex items-center justify-between gap-4 text-sm tabular-nums"
                >
                  <span className="font-medium text-ink">
                    {String(item.displayName ?? "")}
                  </span>
                  <span className="text-ink-muted">
                    {item.date ? formatDate(String(item.date)) : "—"} ·{" "}
                    {Number(item.daysLeft ?? 0)} days left
                  </span>
                </li>
              ))}
            </ul>
          )}
        </div>
      );
    }

    case "list_missing_docs": {
      const items = Array.isArray(data.items)
        ? (data.items as Array<Record<string, unknown>>).slice(0, 20)
        : [];
      const totalCount = Number(data.totalCount ?? items.length);
      return (
        <div className="bg-card rounded-xl border border-subtle p-5 space-y-3 md:col-span-2">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold text-ink">
              {widget.label}
            </h2>
            <span className="text-xs text-ink-muted">
              Showing {items.length} of {totalCount}
            </span>
          </div>
          {items.length === 0 ? (
            <p className="text-sm text-ink-muted">No items.</p>
          ) : (
            <ul className="divide-y divide-subtle">
              {items.map((item, idx) => (
                <li
                  key={String(item.partyId ?? idx)}
                  className="py-2.5 flex items-center justify-between gap-4 text-sm tabular-nums"
                >
                  <span className="font-medium text-ink">
                    {String(item.displayName ?? "")}
                  </span>
                  <span className="text-ink-muted">
                    {Number(item.missingCount ?? 0)} missing ·{" "}
                    {item.oldestDueDate
                      ? formatDate(String(item.oldestDueDate))
                      : "—"}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </div>
      );
    }

    case "list_expiring_docs": {
      const items = Array.isArray(data.items)
        ? (data.items as Array<Record<string, unknown>>).slice(0, 20)
        : [];
      const totalCount = Number(data.totalCount ?? items.length);
      return (
        <div className="bg-card rounded-xl border border-subtle p-5 space-y-3 md:col-span-2">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold text-ink">
              {widget.label}
            </h2>
            <span className="text-xs text-ink-muted">
              Showing {items.length} of {totalCount}
            </span>
          </div>
          {items.length === 0 ? (
            <p className="text-sm text-ink-muted">No items.</p>
          ) : (
            <ul className="divide-y divide-subtle">
              {items.map((item, idx) => (
                <li
                  key={String(item.requestId ?? idx)}
                  className="py-2.5 flex items-center justify-between gap-4 text-sm tabular-nums"
                >
                  <span className="font-medium text-ink">
                    {String(item.displayName ?? "")} — {String(item.label ?? "")}
                  </span>
                  <span className="text-ink-muted">
                    {item.expiresOn ? formatDate(String(item.expiresOn)) : "—"} ·{" "}
                    {Number(item.daysLeft ?? 0)} days left
                  </span>
                </li>
              ))}
            </ul>
          )}
        </div>
      );
    }

    case "completion_pct_by_party": {
      const items = Array.isArray(data.items)
        ? (data.items as Array<Record<string, unknown>>).slice(0, 20)
        : [];
      const totalCount = Number(data.totalCount ?? items.length);
      const overallPct = Number(data.overallPct ?? 0);
      return (
        <div className="bg-card rounded-xl border border-subtle p-5 space-y-3 md:col-span-2">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold text-ink">
              {widget.label} ({overallPct}%)
            </h2>
            <span className="text-xs text-ink-muted">
              Showing {items.length} of {totalCount}
            </span>
          </div>
          {items.length === 0 ? (
            <p className="text-sm text-ink-muted">No items.</p>
          ) : (
            <ul className="divide-y divide-subtle">
              {items.map((item, idx) => (
                <li
                  key={String(item.partyId ?? idx)}
                  className="py-2.5 flex items-center justify-between gap-4 text-sm tabular-nums"
                >
                  <span className="font-medium text-ink">
                    {String(item.displayName ?? "")}
                  </span>
                  <span className="text-ink-muted">
                    {Number(item.pct ?? 0)}% ({Number(item.approvedCount ?? 0)} of{" "}
                    {Number(item.requiredCount ?? 0)})
                  </span>
                </li>
              ))}
            </ul>
          )}
        </div>
      );
    }

    default:
      return (
        <div className="bg-card rounded-xl border border-subtle p-5">
          <h2 className="text-sm font-semibold text-ink">
            {widget.label}
          </h2>
          <p className="text-sm text-ink-muted mt-2">Widget unavailable</p>
        </div>
      );
  }
}

export default function AppDashboardPage() {
  const params = useParams<{ workspaceId: string; appId: string }>();
  const workspaceId = params?.workspaceId ?? "";
  const appId = params?.appId ?? "";

  const [selectedMonth, setSelectedMonth] = useState<string | undefined>(
    undefined
  );
  const [dashboard, setDashboard] = useState<DashboardResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadDashboard = useCallback(async () => {
    if (!workspaceId || !appId) return;
    try {
      const data = await getDashboard(workspaceId, appId, selectedMonth);
      setDashboard(data);
    } catch (err) {
      setError(toAppError(err).message);
    } finally {
      setLoading(false);
    }
  }, [workspaceId, appId, selectedMonth]);

  const handleRetry = () => {
    setLoading(true);
    setError(null);
    void loadDashboard();
  };

  const handleMonthChange = (newMonth: string) => {
    setLoading(true);
    setError(null);
    setSelectedMonth(newMonth);
  };

  useEffect(() => {
    let active = true;
    async function run() {
      if (active) {
        await loadDashboard();
      }
    }
    void run();
    return () => {
      active = false;
    };
  }, [loadDashboard]);

  if (loading) {
    return (
      <div className="space-y-6">
        <div className="flex items-center justify-between">
          <Skeleton className="h-8 w-40" />
          <Skeleton className="h-10 w-36" />
        </div>
        <AppOnboardingCard
        workspaceId={workspaceId}
        appId={appId}
        onSeeded={loadDashboard}
      />

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <Skeleton className="h-28 w-full" />
          <Skeleton className="h-28 w-full" />
        </div>
      </div>
    );
  }

  if (error || !dashboard) {
    return (
      <ErrorState
        message={error || "Something went wrong. Please try again."}
        onRetry={handleRetry}
      />
    );
  }

  const monthOptions = buildMonthOptions(dashboard.today);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-ink tracking-tight">
            Dashboard
          </h1>
          <p className="text-xs text-ink-muted mt-1">
            Updated: {formatGeneratedAt(dashboard.generatedAt)}
          </p>
        </div>

        <label className="flex items-center gap-2 text-sm text-ink-muted">
          <span>Month</span>
          <select
            aria-label="Month selector"
            value={dashboard.month}
            onChange={(e) => handleMonthChange(e.target.value)}
            className="h-10 rounded-md border border-subtle bg-card px-3 text-sm text-ink"
          >
            {monthOptions.map((m) => (
              <option key={m} value={m}>
                {m}
              </option>
            ))}
          </select>
        </label>
      </div>

      <AppOnboardingCard
        workspaceId={workspaceId}
        appId={appId}
        onSeeded={loadDashboard}
      />

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {dashboard.widgets.map((widget) => (
          <WidgetErrorBoundary key={widget.id} label={widget.label}>
            <WidgetCard widget={widget} />
          </WidgetErrorBoundary>
        ))}
      </div>
    </div>
  );
}
