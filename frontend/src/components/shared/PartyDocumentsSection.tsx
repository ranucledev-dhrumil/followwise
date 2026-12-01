"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { FileText } from "lucide-react";
import {
  assignChecklist,
  listPartyDocumentRequests,
  toAppError,
  type AssignChecklistResult,
  type DocumentRequestItem,
  type FormsResponse,
} from "@/lib/api";
import { formatDate } from "@/lib/format";
import { DocumentStatusBadge } from "@/components/shared/DocumentStatusBadge";
import { EmptyState } from "@/components/shared/EmptyState";
import { ErrorState } from "@/components/shared/ErrorState";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";

export interface PartyDocumentsSectionProps {
  workspaceId: string;
  appId: string;
  partyId: string;
  partyType: string;
  checklists: FormsResponse["checklists"];
}

export function PartyDocumentsSection({
  workspaceId,
  appId,
  partyId,
  partyType,
  checklists,
}: PartyDocumentsSectionProps) {
  const matchingChecklists = (checklists ?? []).filter(
    (c) => c.partyType === partyType
  );

  const [requests, setRequests] = useState<DocumentRequestItem[] | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [selectedChecklist, setSelectedChecklist] = useState<string>(
    () => matchingChecklists[0]?.id ?? ""
  );
  const [assigning, setAssigning] = useState(false);
  const [assignError, setAssignError] = useState<string | null>(null);
  const [assignResult, setAssignResult] =
    useState<AssignChecklistResult | null>(null);

  const loadRequests = useCallback(async () => {
    if (!workspaceId || !appId || !partyId) return;
    try {
      const res = await listPartyDocumentRequests(workspaceId, appId, partyId);
      setRequests(res);
      setError(null);
    } catch (err) {
      setError(toAppError(err).message);
    } finally {
      setLoading(false);
    }
  }, [workspaceId, appId, partyId]);

  const handleRetry = () => {
    setLoading(true);
    setError(null);
    void loadRequests();
  };

  useEffect(() => {
    let active = true;
    async function run() {
      if (active) {
        await loadRequests();
      }
    }
    void run();
    return () => {
      active = false;
    };
  }, [loadRequests]);

  const handleAssign = async (e: React.FormEvent) => {
    e.preventDefault();
    const targetChecklist =
      selectedChecklist || matchingChecklists[0]?.id || "";
    if (!targetChecklist) return;
    setAssignError(null);
    setAssigning(true);
    try {
      const result = await assignChecklist(
        workspaceId,
        appId,
        partyId,
        targetChecklist
      );
      setAssignResult(result);
      await loadRequests();
    } catch (err) {
      setAssignError(toAppError(err).message);
    } finally {
      setAssigning(false);
    }
  };

  if (loading) {
    return (
      <section className="space-y-4" aria-label="Loading party documents">
        <Skeleton className="h-7 w-36" />
        <Skeleton className="h-24 w-full" />
      </section>
    );
  }

  if (error || !requests) {
    return (
      <section className="space-y-4">
        <h2 className="text-lg font-semibold text-[#1B1F27]">Documents</h2>
        <ErrorState
          message={error || "Something went wrong. Please try again."}
          onRetry={handleRetry}
        />
      </section>
    );
  }

  return (
    <section className="space-y-4 pt-2">
      <h2 className="text-lg font-semibold text-[#1B1F27]">Documents</h2>

      {matchingChecklists.length > 0 && (
        <div className="bg-white rounded-lg border border-[#E2E5EA] p-4 space-y-3">
          {assignError && (
            <Alert variant="destructive" role="alert">
              <AlertDescription>{assignError}</AlertDescription>
            </Alert>
          )}
          <form
            onSubmit={handleAssign}
            className="flex flex-col sm:flex-row sm:items-end gap-3"
          >
            <div className="flex-1 space-y-1.5">
              <label
                htmlFor="assign-checklist-select"
                className="text-sm font-medium text-[#1B1F27]"
              >
                Assign checklist
              </label>
              <select
                id="assign-checklist-select"
                aria-label="Assign checklist"
                value={selectedChecklist || matchingChecklists[0]?.id || ""}
                disabled={assigning}
                onChange={(e) => setSelectedChecklist(e.target.value)}
                className="w-full min-h-[44px] h-11 rounded-md border border-[#E2E5EA] bg-white px-3 text-sm text-[#1B1F27]"
              >
                {matchingChecklists.map((cl) => (
                  <option key={cl.id} value={cl.id ?? ""}>
                    {cl.label ?? cl.id}
                  </option>
                ))}
              </select>
            </div>
            <Button
              type="submit"
              disabled={assigning}
              className="min-h-[44px] h-11 bg-[#2F4BC0] hover:bg-[#253ca0] text-white"
            >
              {assigning ? "Assigning..." : "Assign"}
            </Button>
          </form>

          {assignResult && (
            <p className="text-sm text-[#5B6472]" role="status">
              Assigned: {assignResult.created.length} created ·{" "}
              {assignResult.skippedExisting} already assigned
            </p>
          )}
        </div>
      )}

      {requests.length === 0 ? (
        <EmptyState
          icon={<FileText className="h-6 w-6" />}
          message="No document requests assigned yet."
        />
      ) : (
        <div className="bg-white rounded-lg border border-[#E2E5EA] divide-y divide-[#E2E5EA]">
          {requests.map((req) => (
            <div
              key={req.id}
              className="px-6 py-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2"
            >
              <div className="space-y-0.5">
                <Link
                  href={`/app/w/${workspaceId}/apps/${appId}/documents/${req.id}`}
                  className="text-sm font-medium text-[#2F4BC0] hover:underline"
                >
                  {req.label}
                </Link>
                <p className="text-xs text-[#5B6472]">
                  {req.dueDate ? `Due ${formatDate(req.dueDate)}` : "No due date"}
                </p>
              </div>
              <DocumentStatusBadge
                status={req.status}
                overdue={req.overdue}
                expired={req.expired}
              />
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
