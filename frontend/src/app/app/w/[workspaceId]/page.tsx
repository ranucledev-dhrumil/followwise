"use client";

import React, { useEffect, useState, useCallback } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { FolderKanban, LogOut, Plus } from "lucide-react";
import {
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

const TEMPLATE_LABELS: Record<string, string> = {
  "rental-property-manager": "Rental Property Manager",
  "client-document-tracker": "Client Document Tracker",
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
      <header className="flex flex-wrap items-center justify-between gap-4 border-b border-[#E2E5EA] pb-4">
        <div className="flex items-center gap-4">
          <Link
            href="/app"
            className="text-xl font-semibold text-[#2F4BC0] tracking-tight"
          >
            FollowWise
          </Link>
          {hasMultipleWorkspaces && me && (
            <label className="flex items-center gap-2 text-sm text-[#5B6472]">
              <span className="sr-only">Workspace</span>
              <select
                aria-label="Workspace switcher"
                value={workspaceId}
                onChange={(e) => router.push(`/app/w/${e.target.value}`)}
                className="h-10 rounded-md border border-[#E2E5EA] bg-white px-3 text-sm text-[#1B1F27]"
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
          {isOwner && (
            <Link
              href={`/app/w/${workspaceId}/new`}
              className="inline-flex items-center justify-center rounded-md bg-[#2F4BC0] hover:bg-[#253ca0] text-white text-sm font-medium px-4 min-h-[44px] h-11"
            >
              <Plus className="h-4 w-4 mr-1.5" />
              Create app
            </Link>
          )}
          <Button
            type="button"
            variant="ghost"
            onClick={() => void signOut()}
            className="text-[#5B6472] hover:text-[#B42318] min-h-[44px] h-11"
          >
            <LogOut className="h-4 w-4 mr-1.5" />
            Sign out
          </Button>
        </div>
      </header>

      <div>
        <h1 className="text-2xl font-bold text-[#1B1F27] tracking-tight">
          {currentWorkspace?.workspaceName || "Apps"}
        </h1>
        <p className="text-sm text-[#5B6472] mt-1">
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
              className="block bg-white rounded-lg border border-[#E2E5EA] p-5 hover:border-[#2F4BC0] transition-colors"
            >
              <h2 className="font-semibold text-base text-[#1B1F27]">
                {app.name}
              </h2>
              <p className="text-sm text-[#5B6472] mt-1">
                {TEMPLATE_LABELS[app.templateKey] ?? app.templateKey}
              </p>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
