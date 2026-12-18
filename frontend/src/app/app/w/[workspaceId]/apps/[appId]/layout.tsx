"use client";

import React, { useEffect, useState, useCallback } from "react";
import Link from "next/link";
import { useParams, usePathname, useRouter } from "next/navigation";
import {
  ArrowLeft,
  Bell,
  FileText,
  LayoutDashboard,
  LogOut,
  PanelLeftClose,
  PanelLeftOpen,
  Receipt,
  Settings,
  Users,
} from "lucide-react";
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
import { AppIcon } from "@/components/shared/AppIcon";
import { ThemeToggle } from "@/components/shared/ThemeToggle";

const SIDEBAR_STORAGE_KEY = "fw_sidebar_collapsed";

function NavItemIcon({ id }: { id: string }) {
  switch (id) {
    case "people":
      return <Users className="h-4 w-4 shrink-0" aria-hidden="true" />;
    case "charges":
      return <Receipt className="h-4 w-4 shrink-0" aria-hidden="true" />;
    case "documents":
      return <FileText className="h-4 w-4 shrink-0" aria-hidden="true" />;
    case "reminders":
      return <Bell className="h-4 w-4 shrink-0" aria-hidden="true" />;
    case "settings":
      return <Settings className="h-4 w-4 shrink-0" aria-hidden="true" />;
    case "dashboard":
    default:
      return <LayoutDashboard className="h-4 w-4 shrink-0" aria-hidden="true" />;
  }
}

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
  const [collapsed, setCollapsed] = useState<boolean>(() => {
    if (typeof window === "undefined") return false;
    try {
      return window.localStorage.getItem(SIDEBAR_STORAGE_KEY) === "true";
    } catch {
      return false;
    }
  });

  const toggleSidebar = () => {
    setCollapsed((prev) => {
      const next = !prev;
      try {
        window.localStorage.setItem(SIDEBAR_STORAGE_KEY, String(next));
      } catch {
        // ignore
      }
      return next;
    });
  };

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
      <div className="min-h-screen flex flex-col lg:flex-row bg-surface">
        <aside className="hidden lg:flex w-[248px] bg-rail border-r border-border flex-col p-6 space-y-4">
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
          className="inline-flex items-center text-sm font-medium text-primary hover:underline"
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
    <div className="min-h-screen bg-surface flex flex-col lg:flex-row">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:absolute focus:z-50 focus:top-2 focus:left-2 focus:px-4 focus:py-2 focus:rounded-md focus:bg-primary focus:text-primary-foreground focus:text-sm focus:font-medium"
      >
        Skip to content
      </a>

      <aside
        data-collapsed={collapsed ? "true" : "false"}
        className={`hidden lg:flex bg-rail border-r border-border flex-col shrink-0 transition-[width] duration-150 ${
          collapsed ? "w-[68px]" : "w-[248px]"
        }`}
      >
        <div className="p-4 border-b border-border space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="h-9 w-9 rounded-lg bg-indigo-soft text-primary flex items-center justify-center shrink-0">
                <AppIcon icon={forms.appIcon} className="h-4 w-4" />
              </div>
              {!collapsed && (
                <div className="text-sm font-semibold text-foreground tracking-tight truncate">
                  {forms.appName}
                </div>
              )}
            </div>
            <button
              type="button"
              onClick={toggleSidebar}
              aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
              title={collapsed ? "Expand sidebar" : "Collapse sidebar"}
              className="inline-flex h-8 w-8 items-center justify-center rounded-md text-muted-foreground hover:bg-muted hover:text-foreground shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              {collapsed ? (
                <PanelLeftOpen className="h-4 w-4" aria-hidden="true" />
              ) : (
                <PanelLeftClose className="h-4 w-4" aria-hidden="true" />
              )}
            </button>
          </div>

          {!collapsed ? (
            <>
              <Link
                href={`/app/w/${workspaceId}`}
                className="inline-flex items-center text-xs text-muted-foreground hover:text-primary"
              >
                <ArrowLeft className="h-3.5 w-3.5 mr-1" />
                All apps
              </Link>
              {apps.length > 0 && (
                <select
                  aria-label="App switcher"
                  value={appId}
                  onChange={(e) =>
                    router.push(`/app/w/${workspaceId}/apps/${e.target.value}`)
                  }
                  className="w-full h-9 rounded-md border border-border bg-background px-2.5 text-sm text-foreground"
                >
                  {apps.map((a) => (
                    <option key={a.id} value={a.id}>
                      {a.name}
                    </option>
                  ))}
                </select>
              )}
            </>
          ) : (
            <Link
              href={`/app/w/${workspaceId}`}
              aria-label="All apps"
              title="All apps"
              className="flex h-9 w-9 mx-auto items-center justify-center rounded-md text-muted-foreground hover:bg-muted hover:text-foreground"
            >
              <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            </Link>
          )}
        </div>

        <nav aria-label="App navigation" className="flex-1 p-3 space-y-1">
          {navItems.map((item) => {
            const active = isItemActive(item);
            return (
              <Link
                key={item.id}
                href={item.href}
                aria-label={item.label}
                title={collapsed ? item.label : undefined}
                aria-current={active ? "page" : undefined}
                className={`flex items-center rounded-md text-sm font-medium transition-colors ${
                  collapsed ? "justify-center px-2 py-2.5" : "gap-3 px-3 py-2.5"
                } ${
                  active
                    ? "bg-indigo-soft text-primary border border-primary/20"
                    : "text-foreground hover:bg-background/70"
                }`}
              >
                <NavItemIcon id={item.id} />
                {!collapsed && <span className="truncate">{item.label}</span>}
              </Link>
            );
          })}
        </nav>

        <div
          className={`p-3 border-t border-border flex items-center ${
            collapsed ? "flex-col gap-2" : "justify-between gap-2"
          }`}
        >
          <Button
            type="button"
            variant="ghost"
            onClick={() => void signOut()}
            aria-label="Sign out"
            title={collapsed ? "Sign out" : undefined}
            className={`text-muted-foreground hover:text-destructive min-h-[44px] h-11 ${
              collapsed ? "w-9 px-0 justify-center" : "flex-1 justify-start"
            }`}
          >
            <LogOut className={collapsed ? "h-4 w-4" : "h-4 w-4 mr-2"} aria-hidden="true" />
            {!collapsed && "Sign out"}
          </Button>
          <ThemeToggle />
        </div>
      </aside>

      <div className="flex-1 flex flex-col min-w-0">
        <header className="lg:hidden bg-background border-b border-border px-4 py-3 space-y-2">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="h-8 w-8 rounded-lg bg-indigo-soft text-primary flex items-center justify-center shrink-0">
                <AppIcon icon={forms.appIcon} className="h-4 w-4" />
              </div>
              <div className="font-semibold text-base text-foreground truncate">
                {forms.appName}
              </div>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <ThemeToggle />
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={() => void signOut()}
                className="text-muted-foreground hover:text-destructive min-h-[44px] h-11"
              >
                <LogOut className="h-4 w-4 mr-1" />
                Sign out
              </Button>
            </div>
          </div>
          {apps.length > 0 && (
            <select
              aria-label="Mobile app switcher"
              value={appId}
              onChange={(e) =>
                router.push(`/app/w/${workspaceId}/apps/${e.target.value}`)
              }
              className="w-full min-h-[44px] h-11 rounded-md border border-border bg-background px-2.5 text-sm text-foreground"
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
                      ? "inline-flex items-center shrink-0 min-h-[44px] px-3 rounded-md text-sm font-medium bg-indigo-soft text-primary border border-primary/20"
                      : "inline-flex items-center shrink-0 min-h-[44px] px-3 rounded-md text-sm font-medium text-foreground hover:bg-muted"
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
