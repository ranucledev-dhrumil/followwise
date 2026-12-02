"use client";

import React, { useCallback, useEffect, useState } from "react";
import { useParams } from "next/navigation";
import {
  AlertCircle,
  Bell,
  BellOff,
  CheckCircle2,
  SkipForward,
} from "lucide-react";
import {
  disableAppReminders,
  enableAppReminders,
  getApp,
  getMe,
  getReminderPreview,
  listReminderEvents,
  toAppError,
  type AppDetail,
  type ReminderEventItem,
  type ReminderPreviewResponse,
} from "@/lib/api";
import { formatDate } from "@/lib/format";
import { EmptyState } from "@/components/shared/EmptyState";
import { ErrorState } from "@/components/shared/ErrorState";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";

const PAGE_SIZE = 20;

export default function RemindersPage() {
  const params = useParams<{ workspaceId: string; appId: string }>();
  const workspaceId = params?.workspaceId ?? "";
  const appId = params?.appId ?? "";

  const [app, setApp] = useState<AppDetail | null>(null);
  const [isOwner, setIsOwner] = useState(false);
  const [preview, setPreview] = useState<ReminderPreviewResponse | null>(null);
  const [events, setEvents] = useState<ReminderEventItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [statusFilter, setStatusFilter] = useState("");
  const [page, setPage] = useState(0);

  const [toggling, setToggling] = useState(false);
  const [toggleError, setToggleError] = useState<string | null>(null);

  const loadData = useCallback(async () => {
    if (!workspaceId || !appId) return;
    try {
      const [appRes, meRes, previewRes, eventsRes] = await Promise.all([
        getApp(workspaceId, appId),
        getMe().catch(() => null),
        getReminderPreview(workspaceId, appId),
        listReminderEvents(workspaceId, appId, {
          status: statusFilter || undefined,
          page,
          size: PAGE_SIZE,
        }),
      ]);
      const ws = meRes?.workspaces?.find((w) => w.workspaceId === workspaceId);
      setIsOwner(ws?.role === "OWNER");
      setApp(appRes);
      setPreview(previewRes);
      setEvents(eventsRes);
      setError(null);
    } catch (err) {
      setError(toAppError(err).message);
    } finally {
      setLoading(false);
    }
  }, [workspaceId, appId, statusFilter, page]);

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

  const handleOptInToggle = async () => {
    if (!app) return;
    setToggling(true);
    setToggleError(null);
    try {
      const currentlyEnabled = Boolean(app.remindersEnabled);
      const res = currentlyEnabled
        ? await disableAppReminders(workspaceId, appId)
        : await enableAppReminders(workspaceId, appId);
      setApp({ ...app, remindersEnabled: res.remindersEnabled });
    } catch (err) {
      setToggleError(toAppError(err).message);
    } finally {
      setToggling(false);
    }
  };

  if (loading) {
    return (
      <div className="space-y-4" aria-label="Loading reminders">
        <Skeleton className="h-8 w-44" />
        <Skeleton className="h-28 w-full" />
        <Skeleton className="h-48 w-full" />
      </div>
    );
  }

  if (error || !app || !preview) {
    return (
      <ErrorState
        message={error || "Something went wrong. Please try again."}
        onRetry={handleRetry}
      />
    );
  }

  const appEnabled = Boolean(app.remindersEnabled);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold text-[#1B1F27] tracking-tight">
          Reminders
        </h1>
        <p className="text-sm text-[#5B6472]">
          Preview upcoming reminders, manage app opt-in, and review delivery
          history.
        </p>
      </div>

      {/* Per-app opt-in card */}
      <div className="bg-white rounded-lg border border-[#E2E5EA] p-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <h2 className="text-lg font-semibold text-[#1B1F27]">
                App reminders
              </h2>
              {appEnabled ? (
                <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 border border-emerald-200 px-2.5 py-0.5 text-xs font-medium text-[#1E7A46]">
                  <Bell className="h-3.5 w-3.5" />
                  Enabled
                </span>
              ) : (
                <span className="inline-flex items-center gap-1 rounded-full bg-[#F6F7F9] border border-[#E2E5EA] px-2.5 py-0.5 text-xs font-medium text-[#5B6472]">
                  <BellOff className="h-3.5 w-3.5" />
                  Disabled
                </span>
              )}
            </div>
            <p className="text-sm text-[#5B6472]">
              {appEnabled
                ? "Automatic reminders are enabled for this app."
                : "Automatic reminders are turned off for this app."}
            </p>
          </div>

          {isOwner && (
            <Button
              type="button"
              variant={appEnabled ? "outline" : "default"}
              disabled={toggling}
              onClick={() => void handleOptInToggle()}
              className={
                appEnabled
                  ? "min-h-[44px] h-11"
                  : "min-h-[44px] h-11 bg-[#2F4BC0] hover:bg-[#253ca0] text-white"
              }
            >
              {toggling
                ? "Saving..."
                : appEnabled
                  ? "Disable reminders"
                  : "Enable reminders"}
            </Button>
          )}
        </div>

        {toggleError && (
          <Alert variant="destructive" role="alert">
            <AlertDescription>{toggleError}</AlertDescription>
          </Alert>
        )}

        {!preview.remindersEnabled && (
          <Alert role="status">
            <AlertCircle className="h-4 w-4" />
            <AlertDescription>
              Global reminders are currently turned off on the server. Preview
              still shows what would be queued once enabled.
            </AlertDescription>
          </Alert>
        )}
      </div>

      {/* Preview section */}
      <section className="space-y-3">
        <h2 className="text-lg font-semibold text-[#1B1F27]">Preview</h2>

        {(preview.blockedByBacklog ||
          preview.capReached ||
          preview.scanLimitReached) && (
          <Alert role="status">
            <AlertCircle className="h-4 w-4" />
            <AlertDescription>
              {[
                preview.blockedByBacklog && "Outbox backlog limit reached.",
                preview.capReached && "Per-run reminder cap reached.",
                preview.scanLimitReached && "Candidate scan limit reached.",
              ]
                .filter(Boolean)
                .join(" ")}
            </AlertDescription>
          </Alert>
        )}

        {preview.items.length === 0 ? (
          <EmptyState
            icon={<Bell className="h-6 w-6" />}
            message="No reminders are due to be queued right now."
          />
        ) : (
          <div className="bg-white rounded-lg border border-[#E2E5EA] divide-y divide-[#E2E5EA]">
            {preview.items.map((item, idx) => (
              <div
                key={`${item.ruleId}-${item.partyId}-${item.subjectId ?? idx}`}
                className="px-6 py-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2"
              >
                <div className="space-y-0.5">
                  <p className="text-sm font-medium text-[#1B1F27]">
                    {item.partyDisplayName} · {item.messageKey}
                  </p>
                  <p className="text-xs text-[#5B6472]">
                    Rule: {item.ruleId} · Scheduled{" "}
                    {item.scheduledFor ? formatDate(item.scheduledFor) : "—"}
                  </p>
                </div>
                {item.skipReason ? (
                  <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 border border-amber-200 px-2.5 py-0.5 text-xs font-medium text-[#9A6200]">
                    <SkipForward className="h-3.5 w-3.5" />
                    Skipped ({item.skipReason})
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1 rounded-full bg-blue-50 border border-blue-200 px-2.5 py-0.5 text-xs font-medium text-[#2F4BC0]">
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    Ready to queue
                  </span>
                )}
              </div>
            ))}
          </div>
        )}
      </section>

      {/* History section */}
      <section className="space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <h2 className="text-lg font-semibold text-[#1B1F27]">History</h2>
          <div className="flex items-center gap-2">
            <label
              htmlFor="reminder-history-status"
              className="text-sm font-medium text-[#1B1F27]"
            >
              Status
            </label>
            <select
              id="reminder-history-status"
              aria-label="History status filter"
              value={statusFilter}
              onChange={(e) => {
                setPage(0);
                setStatusFilter(e.target.value);
              }}
              className="min-h-[44px] h-11 rounded-md border border-[#E2E5EA] bg-white px-3 text-sm text-[#1B1F27]"
            >
              <option value="">All statuses</option>
              <option value="QUEUED">Queued</option>
              <option value="SKIPPED">Skipped</option>
            </select>
          </div>
        </div>

        {events.length === 0 ? (
          <EmptyState
            icon={<Bell className="h-6 w-6" />}
            message="No reminder events recorded yet."
          />
        ) : (
          <>
            <div className="bg-white rounded-lg border border-[#E2E5EA] divide-y divide-[#E2E5EA]">
              {events.map((ev) => (
                <div
                  key={ev.id}
                  className="px-6 py-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2"
                >
                  <div className="space-y-0.5">
                    <p className="text-sm font-medium text-[#1B1F27]">
                      {ev.messageKey} ({ev.recipientKind})
                    </p>
                    <p className="text-xs text-[#5B6472]">
                      Rule: {ev.ruleId} · Scheduled{" "}
                      {ev.scheduledFor ? formatDate(ev.scheduledFor) : "—"}
                    </p>
                  </div>
                  {ev.status === "QUEUED" ? (
                    <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 border border-emerald-200 px-2.5 py-0.5 text-xs font-medium text-[#1E7A46]">
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      Queued
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1 rounded-full bg-[#F6F7F9] border border-[#E2E5EA] px-2.5 py-0.5 text-xs font-medium text-[#5B6472]">
                      <SkipForward className="h-3.5 w-3.5" />
                      Skipped{ev.skipReason ? ` (${ev.skipReason})` : ""}
                    </span>
                  )}
                </div>
              ))}
            </div>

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
              <span className="text-sm text-[#5B6472]">Page {page + 1}</span>
              <Button
                type="button"
                variant="outline"
                disabled={events.length < PAGE_SIZE}
                onClick={() => setPage((p) => p + 1)}
                className="min-h-[44px] h-11"
              >
                Next
              </Button>
            </div>
          </>
        )}
      </section>
    </div>
  );
}
