"use client";

import React, { useEffect, useState, useCallback } from "react";
import Link from "next/link";
import { useParams, usePathname, useRouter } from "next/navigation";
import { LayoutDashboard, LogOut, ArrowLeft } from "lucide-react";
import {
  getForms,
  listApps,
  toAppError,
  type AppSummary,
  type FormsResponse,
} from "@/lib/api";
import {
  buildAppNavItems,
  DEFAULT_IMPLEMENTED_SCREENS,
  type AppNavItem,
} from "@/lib/nav";
import { useAuth } from "@/app/app/auth-provider";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { ErrorState } from "@/components/shared/ErrorState";

interface AppShellProps {
  children: React.ReactNode;
  implementedScreens?: ReadonlySet<string>;
}

export function AppShell({
  children,
  implementedScreens = DEFAULT_IMPLEMENTED_SCREENS,
}: AppShellProps) {
  const params = useParams<{ workspaceId: string; appId: string }>();
  const workspaceId = params?.workspaceId ?? "";
  const appId = params?.appId ?? "";
  const pathname = usePathname();
  const router = useRouter();
  const { signOut } = useAuth();

  const [forms, setForms] = useState<FormsResponse | null>(null);
  const [apps, setApps] = useState<AppSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notFound, setNotFound] = useState(false);

  const loadShell = useCallback(async () => {
    if (!workspaceId || !appId) return;
    try {
      const [formsData, appsData] = await Promise.all([
        getForms(workspaceId, appId),
        listApps(workspaceId),
      ]);
      setForms(formsData);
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
  }, [workspaceId, appId]);

  const handleRetry = () => {
    setLoading(true);
    setError(null);
    setNotFound(false);
    void loadShell();
  };

  useEffect(() => {
    let active = true;
    async function run() {
      if (active) {
        await loadShell();
      }
    }
    void run();
    return () => {
      active = false;
    };
  }, [loadShell]);

  if (loading) {
    return (
      <div className="min-h-screen flex flex-col lg:flex-row bg-[#F6F7F9]">
        <aside className="hidden lg:flex w-64 bg-white border-r border-[#E2E5EA] flex-col p-6 space-y-4">
          <Skeleton className="h-7 w-36" />
          <Skeleton className="h-10 w-full" />
          <Skeleton className="h-10 w-full" />
        </aside>
        <main className="flex-1 p-6 space-y-4">
          <Skeleton className="h-8 w-48" />
          <Skeleton className="h-32 w-full" />
        </main>
      </div>
    );
  }

  if (notFound) {
    return (
      <div className="max-w-[960px] mx-auto p-6 space-y-4">
        <ErrorState title="Not found" message="Not found." />
        <Link
          href={`/app/w/${workspaceId}`}
          className="inline-flex items-center text-sm font-medium text-[#2F4BC0] hover:underline"
        >
          Back to apps
        </Link>
      </div>
    );
  }

  if (error || !forms) {
    return (
      <div className="max-w-[960px] mx-auto p-6">
        <ErrorState
          message={error || "Something went wrong. Please try again."}
          onRetry={handleRetry}
        />
      </div>
    );
  }

  const navItems = buildAppNavItems(
    forms,
    workspaceId,
    appId,
    implementedScreens
  );
  const appHomeHref = `/app/w/${workspaceId}/apps/${appId}`;
  const isItemActive = (item: AppNavItem) => {
    if (!pathname) return false;
    if (item.href === appHomeHref) return pathname === appHomeHref;
    return pathname === item.href || pathname.startsWith(`${item.href}/`);
  };

  return (
    <div className="min-h-screen bg-[#F6F7F9] flex flex-col lg:flex-row">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:absolute focus:z-50 focus:top-2 focus:left-2 focus:px-4 focus:py-2 focus:rounded-md focus:bg-[#2F4BC0] focus:text-white focus:text-sm focus:font-medium"
      >
        Skip to content
      </a>

      <aside className="hidden lg:flex w-64 bg-white border-r border-[#E2E5EA] flex-col shrink-0">
        <div className="p-6 border-b border-[#E2E5EA] space-y-3">
          <Link
            href={`/app/w/${workspaceId}`}
            className="inline-flex items-center text-xs text-[#5B6472] hover:text-[#2F4BC0]"
          >
            <ArrowLeft className="h-3.5 w-3.5 mr-1" />
            All apps
          </Link>
          <div className="text-lg font-semibold text-[#1B1F27] tracking-tight">
            {forms.appName}
          </div>
          {apps.length > 0 && (
            <select
              aria-label="App switcher"
              value={appId}
              onChange={(e) =>
                router.push(`/app/w/${workspaceId}/apps/${e.target.value}`)
              }
              className="w-full h-10 rounded-md border border-[#E2E5EA] bg-white px-2.5 text-sm text-[#1B1F27]"
            >
              {apps.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.name}
                </option>
              ))}
            </select>
          )}
        </div>

        <nav aria-label="App navigation" className="flex-1 p-4 space-y-1">
          {navItems.map((item) => {
            const active = isItemActive(item);
            return (
              <Link
                key={item.id}
                href={item.href}
                aria-current={active ? "page" : undefined}
                className={
                  active
                    ? "flex items-center gap-3 px-3 py-2.5 rounded-md text-sm font-medium bg-[#F6F7F9] text-[#2F4BC0] border border-[#E2E5EA]"
                    : "flex items-center gap-3 px-3 py-2.5 rounded-md text-sm font-medium text-[#1B1F27] hover:bg-[#F6F7F9]"
                }
              >
                <LayoutDashboard className="h-4 w-4" />
                {item.label}
              </Link>
            );
          })}
        </nav>

        <div className="p-4 border-t border-[#E2E5EA]">
          <Button
            type="button"
            variant="ghost"
            onClick={() => void signOut()}
            className="w-full justify-start text-[#5B6472] hover:text-[#B42318] hover:bg-rose-50 min-h-[44px] h-11"
          >
            <LogOut className="h-4 w-4 mr-2" />
            Sign out
          </Button>
        </div>
      </aside>

      <div className="flex-1 flex flex-col min-w-0">
        <header className="lg:hidden bg-white border-b border-[#E2E5EA] px-4 py-3 space-y-2">
          <div className="flex items-center justify-between gap-2">
            <div className="font-semibold text-base text-[#1B1F27] truncate">
              {forms.appName}
            </div>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => void signOut()}
              className="text-[#5B6472] hover:text-[#B42318] min-h-[44px] h-11"
            >
              <LogOut className="h-4 w-4 mr-1" />
              Sign out
            </Button>
          </div>
          {apps.length > 0 && (
            <select
              aria-label="Mobile app switcher"
              value={appId}
              onChange={(e) =>
                router.push(`/app/w/${workspaceId}/apps/${e.target.value}`)
              }
              className="w-full min-h-[44px] h-11 rounded-md border border-[#E2E5EA] bg-white px-2.5 text-sm text-[#1B1F27]"
            >
              {apps.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.name}
                </option>
              ))}
            </select>
          )}
          <nav
            aria-label="Mobile navigation"
            className="flex items-center gap-2 overflow-x-auto pb-1"
          >
            {navItems.map((item) => {
              const active = isItemActive(item);
              return (
                <Link
                  key={item.id}
                  href={item.href}
                  aria-current={active ? "page" : undefined}
                  className={
                    active
                      ? "inline-flex items-center shrink-0 min-h-[44px] px-3 rounded-md text-sm font-medium bg-[#F6F7F9] text-[#2F4BC0] border border-[#E2E5EA]"
                      : "inline-flex items-center shrink-0 min-h-[44px] px-3 rounded-md text-sm font-medium text-[#1B1F27] hover:bg-[#F6F7F9]"
                  }
                >
                  {item.label}
                </Link>
              );
            })}
          </nav>
        </header>

        <main
          id="main-content"
          className="flex-1 w-full max-w-[1120px] mx-auto p-4 sm:p-6 lg:p-8"
        >
          {children}
        </main>
      </div>
    </div>
  );
}

export default function AppIdLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return <AppShell>{children}</AppShell>;
}
