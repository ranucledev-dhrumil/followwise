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
      <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 border border-emerald-200 px-2.5 py-0.5 text-xs font-medium text-[#1E7A46]">
        <CheckCircle2 className="h-3.5 w-3.5" />
        Approved
      </span>
    );
  } else if (norm === "RECEIVED") {
    badge = (
      <span className="inline-flex items-center gap-1 rounded-full bg-blue-50 border border-blue-200 px-2.5 py-0.5 text-xs font-medium text-[#2F4BC0]">
        <FileCheck className="h-3.5 w-3.5" />
        Received
      </span>
    );
  } else if (norm === "REJECTED") {
    badge = (
      <span className="inline-flex items-center gap-1 rounded-full bg-rose-50 border border-rose-200 px-2.5 py-0.5 text-xs font-medium text-[#B42318]">
        <XCircle className="h-3.5 w-3.5" />
        Rejected
      </span>
    );
  } else if (norm === "CANCELLED") {
    badge = (
      <span className="inline-flex items-center gap-1 rounded-full bg-[#F6F7F9] border border-[#E2E5EA] px-2.5 py-0.5 text-xs font-medium text-[#5B6472]">
        <Ban className="h-3.5 w-3.5" />
        Cancelled
      </span>
    );
  } else {
    badge = (
      <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 border border-amber-200 px-2.5 py-0.5 text-xs font-medium text-[#9A6200]">
        <Clock className="h-3.5 w-3.5" />
        Pending
      </span>
    );
  }

  return (
    <span className="inline-flex items-center gap-1.5 flex-wrap">
      {badge}
      {overdue && (
        <span className="inline-flex items-center gap-1 rounded-full bg-rose-50 border border-rose-200 px-2 py-0.5 text-xs font-medium text-[#B42318]">
          <AlertCircle className="h-3.5 w-3.5" />
          Overdue
        </span>
      )}
      {expired && (
        <span className="inline-flex items-center gap-1 rounded-full bg-rose-50 border border-rose-200 px-2 py-0.5 text-xs font-medium text-[#B42318]">
          <AlertCircle className="h-3.5 w-3.5" />
          Expired
        </span>
      )}
    </span>
  );
}
