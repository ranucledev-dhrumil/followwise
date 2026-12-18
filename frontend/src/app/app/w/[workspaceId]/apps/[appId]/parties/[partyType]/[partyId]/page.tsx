"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import {
  Archive,
  ArrowLeft,
  Bell,
  BellOff,
  CheckCircle2,
  Pencil,
  RefreshCw,
  RotateCcw,
} from "lucide-react";
import {
  archiveParty,
  getForms,
  getMe,
  getParty,
  pausePartyReminders,
  restoreParty,
  resumePartyReminders,
  toAppError,
  updateParty,
  type FormsResponse,
  type PartyRecord,
  type WorkspaceRole,
} from "@/lib/api";
import { DynamicPartyForm } from "@/components/shared/DynamicPartyForm";
import { PartyDocumentsSection } from "@/components/shared/PartyDocumentsSection";
import { PartyLedgerSection } from "@/components/shared/PartyLedgerSection";
import { PartyPortalSection } from "@/components/shared/PartyPortalSection";
import { formatPartyFieldValue } from "@/components/shared/party-field-format";
import { ErrorState } from "@/components/shared/ErrorState";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";

export default function PartyDetailPage() {
  const params = useParams<{
    workspaceId: string;
    appId: string;
    partyType: string;
    partyId: string;
  }>();
  const workspaceId = params?.workspaceId ?? "";
  const appId = params?.appId ?? "";
  const partyType = params?.partyType ?? "";
  const partyId = params?.partyId ?? "";

  const [forms, setForms] = useState<FormsResponse | null>(null);
  const [party, setParty] = useState<PartyRecord | null>(null);
  const [workspaceRole, setWorkspaceRole] = useState<WorkspaceRole | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [notFound, setNotFound] = useState(false);

  const [editing, setEditing] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [staleConflict, setStaleConflict] = useState(false);
  const [archiving, setArchiving] = useState(false);
  const [togglingReminders, setTogglingReminders] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);
  const [actionStaleConflict, setActionStaleConflict] = useState(false);

  const loadDetail = useCallback(async () => {
    if (!workspaceId || !appId || !partyType || !partyId) return;
    try {
      const [formsRes, partyRes] = await Promise.all([
        getForms(workspaceId, appId),
        getParty(workspaceId, appId, partyId),
      ]);
      const matched = formsRes.partyTypes.find((pt) => pt.id === partyType);
      if (!matched) {
        setNotFound(true);
        return;
      }
      setForms(formsRes);
      setParty(partyRes);
      setLoadError(null);
      setNotFound(false);
      setStaleConflict(false);
      setSubmitError(null);
    } catch (err) {
      const appErr = toAppError(err);
      if (appErr.status === 404) {
        setNotFound(true);
      } else {
        setLoadError(appErr.message);
      }
    } finally {
      setLoading(false);
    }
  }, [workspaceId, appId, partyType, partyId]);

  const handleRetry = () => {
    setLoading(true);
    setLoadError(null);
    setNotFound(false);
    void loadDetail();
  };

  useEffect(() => {
    let active = true;
    async function run() {
      if (active) {
        await loadDetail();
      }
    }
    void run();
    return () => {
      active = false;
    };
  }, [loadDetail]);

  useEffect(() => {
    let active = true;
    if (!workspaceId || typeof getMe !== "function") return;
    Promise.resolve(getMe())
      .then((meRes) => {
        if (!active) return;
        const ws = meRes?.workspaces?.find((w) => w.workspaceId === workspaceId);
        setWorkspaceRole(ws?.role ?? null);
      })
      .catch(() => {
        if (active) setWorkspaceRole(null);
      });
    return () => {
      active = false;
    };
  }, [workspaceId]);

  const handleUpdate = async (data: Record<string, unknown>) => {
    if (!party) return;
    setSubmitting(true);
    setSubmitError(null);
    setStaleConflict(false);
    try {
      const updated = await updateParty(workspaceId, appId, partyId, {
        expectedVersion: party.version,
        data,
      });
      setParty(updated);
      setEditing(false);
    } catch (err) {
      const appErr = toAppError(err);
      setSubmitError(appErr.message);
      if (appErr.status === 409 && appErr.type === "stale_version") {
        setStaleConflict(true);
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handleRefreshAfterConflict = async () => {
    setActionError(null);
    setActionStaleConflict(false);
    try {
      const fresh = await getParty(workspaceId, appId, partyId);
      setParty(fresh);
      setStaleConflict(false);
      setSubmitError(null);
    } catch (err) {
      setActionError(toAppError(err).message);
    }
  };

  const handleRemindersToggle = async () => {
    if (!party) return;
    setTogglingReminders(true);
    setActionError(null);
    setActionStaleConflict(false);
    try {
      const updated = party.remindersPaused
        ? await resumePartyReminders(workspaceId, appId, partyId, party.version)
        : await pausePartyReminders(workspaceId, appId, partyId, party.version);
      setParty(updated);
    } catch (err) {
      const appErr = toAppError(err);
      setActionError(appErr.message);
      if (appErr.status === 409 && appErr.type === "stale_version") {
        setActionStaleConflict(true);
      }
    } finally {
      setTogglingReminders(false);
    }
  };

  const handleArchiveToggle = async () => {
    if (!party) return;
    setArchiving(true);
    setActionError(null);
    try {
      const updated = party.archived
        ? await restoreParty(workspaceId, appId, partyId)
        : await archiveParty(workspaceId, appId, partyId);
      setParty(updated);
    } catch (err) {
      setActionError(toAppError(err).message);
    } finally {
      setArchiving(false);
    }
  };

  if (loading) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-8 w-56" />
        <Skeleton className="h-64 w-full" />
      </div>
    );
  }

  if (notFound) {
    return <ErrorState title="Not found" message="Not found." />;
  }

  if (loadError || !forms || !party) {
    return (
      <ErrorState
        message={loadError || "Something went wrong. Please try again."}
        onRetry={handleRetry}
      />
    );
  }

  const partyTypeForm = forms.partyTypes.find((pt) => pt.id === partyType);
  if (!partyTypeForm) {
    return <ErrorState title="Not found" message="Not found." />;
  }

  const listHref = `/app/w/${workspaceId}/apps/${appId}/parties/${partyType}`;
  const allFields = partyTypeForm.fields ?? [];

  return (
    <div className="max-w-2xl space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-4">
        <div className="space-y-1">
          <Link
            href={listHref}
            className="inline-flex items-center text-sm text-ink-muted hover:text-primary mb-1"
          >
            <ArrowLeft className="h-4 w-4 mr-1" />
            Back to {partyTypeForm.label}
          </Link>
          <div className="flex items-center gap-3 flex-wrap">
            <h1 className="text-2xl font-semibold text-ink tracking-tight">
              {party.displayName}
            </h1>
            {party.archived ? (
              <span className="inline-flex items-center gap-1 rounded-full bg-surface border border-subtle px-2.5 py-0.5 text-xs font-medium text-ink-muted">
                <Archive className="h-3.5 w-3.5" />
                Archived
              </span>
            ) : (
              <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 border border-emerald-200 px-2.5 py-0.5 text-xs font-medium text-[#1E7A46] dark:text-emerald-400 dark:bg-emerald-500/15 dark:border-emerald-500/30 dark:text-emerald-300">
                <CheckCircle2 className="h-3.5 w-3.5" />
                Active
              </span>
            )}
          </div>
        </div>

        <div className="flex items-center gap-2">
          {!editing && (
            <Button
              type="button"
              variant="outline"
              onClick={() => {
                setEditing(true);
                setSubmitError(null);
                setStaleConflict(false);
              }}
              className="min-h-[44px] h-11"
            >
              <Pencil className="h-4 w-4 mr-1.5" />
              Edit
            </Button>
          )}
          <Button
            type="button"
            variant="outline"
            disabled={archiving}
            onClick={() => void handleArchiveToggle()}
            className="min-h-[44px] h-11"
          >
            {party.archived ? (
              <>
                <RotateCcw className="h-4 w-4 mr-1.5" />
                {archiving ? "Restoring..." : "Restore"}
              </>
            ) : (
              <>
                <Archive className="h-4 w-4 mr-1.5" />
                {archiving ? "Archiving..." : "Archive"}
              </>
            )}
          </Button>
        </div>
      </div>

      {actionError && (
        <Alert variant="destructive" role="alert">
          <AlertDescription className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
            <span>{actionError}</span>
            {actionStaleConflict && (
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => void handleRefreshAfterConflict()}
                className="min-h-[44px] h-11 shrink-0 bg-card text-ink"
              >
                <RefreshCw className="h-4 w-4 mr-1.5" />
                Refresh
              </Button>
            )}
          </AlertDescription>
        </Alert>
      )}

      {editing ? (
        <div className="bg-card rounded-lg border border-subtle p-6 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-semibold text-ink">Edit details</h2>
            <Button
              type="button"
              variant="ghost"
              disabled={submitting}
              onClick={() => {
                setEditing(false);
                setSubmitError(null);
                setStaleConflict(false);
              }}
              className="min-h-[44px] h-11"
            >
              Cancel
            </Button>
          </div>

          {staleConflict && (
            <Alert variant="destructive" role="alert">
              <AlertDescription className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                <span>
                  {submitError ||
                    "This record was updated elsewhere. Refresh to load the latest version."}
                </span>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => void handleRefreshAfterConflict()}
                  className="min-h-[44px] h-11 shrink-0 bg-card text-ink"
                >
                  <RefreshCw className="h-4 w-4 mr-1.5" />
                  Refresh
                </Button>
              </AlertDescription>
            </Alert>
          )}

          <DynamicPartyForm
            key={`${party.id}-${party.version}`}
            partyTypeForm={partyTypeForm}
            mode="edit"
            initialData={party.data}
            workspaceId={workspaceId}
            appId={appId}
            onSubmit={handleUpdate}
            submitting={submitting}
            error={staleConflict ? null : submitError}
          />
        </div>
      ) : (
        <div className="bg-card rounded-lg border border-subtle divide-y divide-subtle">
          {allFields.map((field) => {
            const id = field.id ?? "";
            const val = party.data?.[id];
            const isArchivedField = Boolean(field.hidden || field.readOnly);
            return (
              <div
                key={id}
                className="px-6 py-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-1"
              >
                <dt className="text-sm font-medium text-ink-muted">
                  {field.label || id}
                  {isArchivedField && (
                    <span className="ml-2 text-xs font-normal text-ink-muted">
                      (Read-only)
                    </span>
                  )}
                </dt>
                <dd className="text-sm text-ink tabular-nums">
                  {formatPartyFieldValue(val, field, forms.currency)}
                </dd>
              </div>
            );
          })}
        </div>
      )}

      {forms.ledgerMode !== "hidden" && (
        <PartyLedgerSection
          workspaceId={workspaceId}
          appId={appId}
          partyId={partyId}
          currency={forms.currency}
          mode={forms.ledgerMode === "payroll" ? "payroll" : "charges"}
        />
      )}

      <PartyDocumentsSection
        workspaceId={workspaceId}
        appId={appId}
        partyId={partyId}
        partyType={party.type}
        checklists={forms.checklists}
      />

      <section className="bg-card rounded-lg border border-subtle p-6 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <h2 className="text-lg font-semibold text-ink">Reminders</h2>
            {party.remindersPaused ? (
              <span className="inline-flex items-center gap-1 rounded-full bg-surface border border-subtle px-2.5 py-0.5 text-xs font-medium text-ink-muted">
                <BellOff className="h-3.5 w-3.5" />
                Paused
              </span>
            ) : (
              <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 border border-emerald-200 px-2.5 py-0.5 text-xs font-medium text-[#1E7A46] dark:text-emerald-400 dark:bg-emerald-500/15 dark:border-emerald-500/30 dark:text-emerald-300">
                <Bell className="h-3.5 w-3.5" />
                Active
              </span>
            )}
          </div>
          <p className="text-sm text-ink-muted">
            {party.remindersPaused
              ? "Reminders are paused for this person."
              : "Reminders will be sent according to app rules."}
          </p>
        </div>

        <Button
          type="button"
          variant="outline"
          disabled={togglingReminders}
          onClick={() => void handleRemindersToggle()}
          className="min-h-[44px] h-11"
        >
          {party.remindersPaused ? (
            <>
              <Bell className="h-4 w-4 mr-1.5" />
              {togglingReminders ? "Resuming..." : "Resume reminders"}
            </>
          ) : (
            <>
              <BellOff className="h-4 w-4 mr-1.5" />
              {togglingReminders ? "Pausing..." : "Pause reminders"}
            </>
          )}
        </Button>
      </section>

      <PartyPortalSection
        workspaceId={workspaceId}
        appId={appId}
        partyId={partyId}
        workspaceRole={workspaceRole}
      />
    </div>
  );
}
