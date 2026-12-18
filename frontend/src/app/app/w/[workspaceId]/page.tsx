"use client";

import React, { useEffect, useState, useCallback } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { FolderKanban, LogOut, Plus } from "lucide-react";
import {
  deleteWorkspace,
  exportWorkspace,
  getMe,
  listApps,
  toAppError,
  type AppSummary,
  type MeResponse,
} from "@/lib/api";
import { useAuth } from "@/app/app/auth-provider";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { EmptyState } from "@/components/shared/EmptyState";
import { ErrorState } from "@/components/shared/ErrorState";
import { WorkspaceBillingCard } from "@/components/shared/WorkspaceBillingCard";
import { AppIcon } from "@/components/shared/AppIcon";
import { ThemeToggle } from "@/components/shared/ThemeToggle";

const TEMPLATE_LABELS: Record<string, string> = {
  "rental-property-manager": "Rental Property Manager",
  "client-document-tracker": "Client Document Tracker",
  "tutor-class-manager": "Tutor / Class Manager",
};

export default function WorkspaceAppsPage() {
  const params = useParams<{ workspaceId: string }>();
  const workspaceId = params?.workspaceId ?? "";
  const router = useRouter();
  const { signOut } = useAuth();

  const [me, setMe] = useState<MeResponse | null>(null);
  const [apps, setApps] = useState<AppSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notFound, setNotFound] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
  const [deleteInput, setDeleteInput] = useState("");
  const [deleting, setDeleting] = useState(false);

  const loadData = useCallback(async () => {
    if (!workspaceId) return;
    try {
      const [meData, appsData] = await Promise.all([
        getMe(),
        listApps(workspaceId),
      ]);
      setMe(meData);
      setApps(appsData);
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
  }, [workspaceId]);

  const handleRetry = () => {
    setLoading(true);
    setError(null);
    setNotFound(false);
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

  const currentWorkspace = me?.workspaces?.find(
    (w) => w.workspaceId === workspaceId
  );
  const isOwner = currentWorkspace?.role === "OWNER";
  const hasMultipleWorkspaces = (me?.workspaces?.length ?? 0) > 1;
  const workspaceName = currentWorkspace?.workspaceName ?? "";

  const handleExport = async () => {
    setExporting(true);
    setActionError(null);
    try {
      const blob = await exportWorkspace(workspaceId);
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = "workspace-export.json";
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
    } catch (err) {
      setActionError(toAppError(err).message);
    } finally {
      setExporting(false);
    }
  };

  const handleDeleteWorkspace = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!workspaceName || deleteInput !== workspaceName) return;
    setDeleting(true);
    setActionError(null);
    try {
      await deleteWorkspace(workspaceId);
      router.push("/app");
    } catch (err) {
      setActionError(toAppError(err).message);
      setDeleting(false);
    }
  };

  if (loading) {
    return (
      <div className="max-w-[1120px] mx-auto p-6 space-y-6">
        <div className="flex items-center justify-between">
          <Skeleton className="h-8 w-48" />
          <Skeleton className="h-10 w-32" />
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <Skeleton className="h-28 w-full" />
          <Skeleton className="h-28 w-full" />
        </div>
      </div>
    );
  }

  if (notFound) {
    return (
      <div className="max-w-[1120px] mx-auto p-6 space-y-4">
        <ErrorState title="Not found" message="Not found." />
        <Link
          href="/app"
          className="inline-flex items-center text-sm font-medium text-[#2F4BC0] hover:underline"
        >
          Back to workspaces
        </Link>
      </div>
    );
  }

  if (error) {
    return (
      <div className="max-w-[1120px] mx-auto p-6">
        <ErrorState message={error} onRetry={handleRetry} />
      </div>
    );
  }

  return (
    <div className="max-w-[1120px] mx-auto p-6 space-y-6">
      <header className="flex flex-wrap items-center justify-between gap-4 border-b border-border pb-4">
        <div className="flex items-center gap-4">
          <Link
            href="/app"
            className="text-xl font-semibold text-primary tracking-tight"
          >
            FollowWise
          </Link>
          {hasMultipleWorkspaces && me && (
            <label className="flex items-center gap-2 text-sm text-muted-foreground">
              <span className="sr-only">Workspace</span>
              <select
                aria-label="Workspace switcher"
                value={workspaceId}
                onChange={(e) => router.push(`/app/w/${e.target.value}`)}
                className="h-10 rounded-md border border-border bg-background px-3 text-sm text-foreground"
              >
                {me.workspaces.map((ws) => (
                  <option key={ws.workspaceId} value={ws.workspaceId}>
                    {ws.workspaceName}
                  </option>
                ))}
              </select>
            </label>
          )}
        </div>

        <div className="flex items-center gap-3">
          <ThemeToggle />
          {isOwner && (
            <Link
              href={`/app/w/${workspaceId}/new`}
              className="inline-flex items-center justify-center rounded-md bg-primary hover:bg-indigo-hover text-primary-foreground text-sm font-medium px-4 min-h-[44px] h-11"
            >
              <Plus className="h-4 w-4 mr-1.5" />
              Create app
            </Link>
          )}
          <Button
            type="button"
            variant="ghost"
            onClick={() => void signOut()}
            className="text-muted-foreground hover:text-destructive min-h-[44px] h-11"
          >
            <LogOut className="h-4 w-4 mr-1.5" />
            Sign out
          </Button>
        </div>
      </header>

      <div>
        <h1 className="text-2xl font-bold text-foreground tracking-tight">
          {currentWorkspace?.workspaceName || "Apps"}
        </h1>
        <p className="text-sm text-muted-foreground mt-1">
          Open an app to view its dashboard and records.
        </p>
      </div>

      {apps.length === 0 ? (
        <EmptyState
          icon={<FolderKanban className="h-6 w-6" />}
          message="No apps yet. Create your first app."
          action={
            isOwner
              ? {
                  label: "Create your first app",
                  href: `/app/w/${workspaceId}/new`,
                }
              : undefined
          }
        />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {apps.map((app) => (
            <Link
              key={app.id}
              href={`/app/w/${workspaceId}/apps/${app.id}`}
              className="flex items-start gap-3.5 bg-card rounded-lg border border-border p-5 hover:border-primary transition-colors"
            >
              <div className="h-10 w-10 rounded-lg bg-indigo-soft text-primary flex items-center justify-center shrink-0">
                <AppIcon icon={app.appIcon} className="h-5 w-5" />
              </div>
              <div className="min-w-0">
                <h2 className="font-semibold text-base text-foreground truncate">
                  {app.name}
                </h2>
                <p className="text-sm text-muted-foreground mt-1">
                  {TEMPLATE_LABELS[app.templateKey] ?? app.templateKey}
                </p>
              </div>
            </Link>
          ))}
        </div>
      )}

      {isOwner && <WorkspaceBillingCard workspaceId={workspaceId} />}

      {isOwner && (
        <section
          aria-label="Workspace data and deletion"
          className="bg-white rounded-lg border border-[#E2E5EA] p-5 space-y-4"
        >
          <div className="space-y-1">
            <h2 className="text-base font-semibold text-[#1B1F27]">
              Workspace data &amp; deletion
            </h2>
            <p className="text-sm text-[#5B6472]">
              Export your workspace records as JSON or permanently delete this
              workspace and all its files.
            </p>
          </div>

          {actionError && (
            <p role="alert" className="text-sm text-[#B42318]">
              {actionError}
            </p>
          )}

          <div className="flex flex-wrap items-center gap-3">
            <Button
              type="button"
              variant="outline"
              disabled={exporting || deleting}
              onClick={() => void handleExport()}
              className="min-h-[44px] h-11"
            >
              {exporting ? "Exporting..." : "Export workspace data"}
            </Button>
            {!showDeleteConfirm && (
              <Button
                type="button"
                variant="outline"
                disabled={exporting || deleting}
                onClick={() => setShowDeleteConfirm(true)}
                className="min-h-[44px] h-11 text-[#B42318] border-[#FECDCA] hover:bg-[#FEF3F2]"
              >
                Delete workspace
              </Button>
            )}
          </div>

          {showDeleteConfirm && (
            <form
              onSubmit={(e) => void handleDeleteWorkspace(e)}
              className="rounded-md border border-[#FECDCA] bg-[#FEF3F2] p-4 space-y-3"
            >
              <p className="text-sm text-[#1B1F27]">
                This permanently deletes <strong>{workspaceName}</strong>, all
                apps, ledger entries, and uploaded documents. Type{" "}
                <strong>{workspaceName}</strong> to confirm.
              </p>
              <label className="block text-sm font-medium text-[#1B1F27]">
                <span className="sr-only">Confirm workspace name</span>
                <input
                  type="text"
                  value={deleteInput}
                  onChange={(e) => setDeleteInput(e.target.value)}
                  placeholder={workspaceName}
                  aria-label="Confirm workspace name"
                  className="w-full max-w-sm h-11 rounded-md border border-[#E2E5EA] bg-white px-3 text-sm text-[#1B1F27]"
                />
              </label>
              <div className="flex flex-wrap items-center gap-3">
                <Button
                  type="submit"
                  disabled={deleting || deleteInput !== workspaceName}
                  className="min-h-[44px] h-11 bg-[#B42318] hover:bg-[#912018] text-white"
                >
                  {deleting ? "Deleting..." : "Confirm delete workspace"}
                </Button>
                <Button
                  type="button"
                  variant="ghost"
                  disabled={deleting}
                  onClick={() => {
                    setShowDeleteConfirm(false);
                    setDeleteInput("");
                  }}
                  className="min-h-[44px] h-11"
                >
                  Cancel
                </Button>
              </div>
            </form>
          )}
        </section>
      )}
    </div>
  );
}
