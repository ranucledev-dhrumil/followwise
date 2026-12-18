"use client";

import React from "react";
import {
  AlertCircle,
  Ban,
  CheckCircle2,
  Clock,
  FileCheck,
  XCircle,
} from "lucide-react";

export function DocumentStatusBadge({
  status,
  overdue,
  expired,
}: {
  status: string;
  overdue?: boolean;
  expired?: boolean;
}) {
  const norm = status.toUpperCase();

  let badge: React.ReactNode;
  if (norm === "APPROVED") {
    badge = (
      <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 border border-emerald-200 px-2.5 py-0.5 text-xs font-medium text-[#1E7A46] dark:bg-emerald-500/15 dark:border-emerald-500/30 dark:text-emerald-300">
        <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
        Approved
      </span>
    );
  } else if (norm === "RECEIVED") {
    badge = (
      <span className="inline-flex items-center gap-1 rounded-full bg-indigo-50 border border-indigo-200 px-2.5 py-0.5 text-xs font-medium text-primary dark:bg-indigo-500/15 dark:border-indigo-500/30 dark:text-indigo-300">
        <FileCheck className="h-3.5 w-3.5" aria-hidden="true" />
        Received
      </span>
    );
  } else if (norm === "REJECTED") {
    badge = (
      <span className="inline-flex items-center gap-1 rounded-full bg-rose-50 border border-rose-200 px-2.5 py-0.5 text-xs font-medium text-[#B42318] dark:bg-rose-500/15 dark:border-rose-500/30 dark:text-rose-300">
        <XCircle className="h-3.5 w-3.5" aria-hidden="true" />
        Rejected
      </span>
    );
  } else if (norm === "CANCELLED") {
    badge = (
      <span className="inline-flex items-center gap-1 rounded-full bg-surface border border-subtle px-2.5 py-0.5 text-xs font-medium text-ink-muted">
        <Ban className="h-3.5 w-3.5" aria-hidden="true" />
        Cancelled
      </span>
    );
  } else {
    badge = (
      <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 border border-amber-200 px-2.5 py-0.5 text-xs font-medium text-[#9A6200] dark:bg-amber-500/15 dark:border-amber-500/30 dark:text-amber-300">
        <Clock className="h-3.5 w-3.5" aria-hidden="true" />
        Pending
      </span>
    );
  }

  return (
    <span className="inline-flex items-center gap-1.5 flex-wrap">
      {badge}
      {overdue && (
        <span className="inline-flex items-center gap-1 rounded-full bg-rose-50 border border-rose-200 px-2 py-0.5 text-xs font-medium text-[#B42318] dark:bg-rose-500/15 dark:border-rose-500/30 dark:text-rose-300">
          <AlertCircle className="h-3.5 w-3.5" aria-hidden="true" />
          Overdue
        </span>
      )}
      {expired && (
        <span className="inline-flex items-center gap-1 rounded-full bg-rose-50 border border-rose-200 px-2 py-0.5 text-xs font-medium text-[#B42318] dark:bg-rose-500/15 dark:border-rose-500/30 dark:text-rose-300">
          <AlertCircle className="h-3.5 w-3.5" aria-hidden="true" />
          Expired
        </span>
      )}
    </span>
  );
}
