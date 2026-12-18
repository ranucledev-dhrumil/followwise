"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowRight, FolderKanban, LogOut } from "lucide-react";
import {
  listPortalParties,
  logout,
  toAppError,
  type PortalPartyItem,
} from "@/lib/api";
import { EmptyState } from "@/components/shared/EmptyState";
import { ErrorState } from "@/components/shared/ErrorState";
import { AppIcon } from "@/components/shared/AppIcon";
import { ThemeToggle } from "@/components/shared/ThemeToggle";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";

export default function PortalHomePage() {
  const router = useRouter();
  const [parties, setParties] = useState<PortalPartyItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [signingOut, setSigningOut] = useState(false);

  const loadParties = useCallback(async () => {
    try {
      const res = await listPortalParties();
      setParties(res);
      setError(null);
    } catch (err) {
      setError(toAppError(err).message);
    } finally {
      setLoading(false);
    }
  }, []);

  const handleRetry = () => {
    setLoading(true);
    setError(null);
    void loadParties();
  };

  useEffect(() => {
    let active = true;
    async function run() {
      if (active) {
        await loadParties();
      }
    }
    void run();
    return () => {
      active = false;
    };
  }, [loadParties]);

  const handleSignOut = async () => {
    setSigningOut(true);
    try {
      await logout();
    } finally {
      router.push("/login");
    }
  };

  return (
    <div className="min-h-screen bg-surface">
      <div className="max-w-[760px] mx-auto p-6 space-y-6">
        <header className="flex items-center justify-between gap-4 border-b border-subtle pb-4">
          <Link
            href="/portal"
            className="text-xl font-semibold text-primary tracking-tight"
          >
            FollowWise Portal
          </Link>
          <div className="flex items-center gap-2">
            <ThemeToggle />
            <Button
              type="button"
              variant="ghost"
              disabled={signingOut}
              onClick={() => void handleSignOut()}
              className="text-ink-muted hover:text-destructive min-h-[44px] h-11"
            >
              <LogOut className="h-4 w-4 mr-1.5" />
              Sign out
            </Button>
          </div>
        </header>

        <div>
          <h1 className="text-2xl font-bold text-ink tracking-tight">
            Your portal
          </h1>
          <p className="text-sm text-ink-muted mt-1">
            View your balance, due dates, and requested documents.
          </p>
        </div>

        {loading ? (
          <div className="space-y-3">
            <Skeleton className="h-24 w-full" />
            <Skeleton className="h-24 w-full" />
          </div>
        ) : error ? (
          <ErrorState message={error} onRetry={handleRetry} />
        ) : parties.length === 0 ? (
          <EmptyState
            icon={<FolderKanban className="h-6 w-6" />}
            message="No portal access is currently linked to your account."
          />
        ) : (
          <div className="space-y-3">
            {parties.map((p) => (
              <Link
                key={p.partyId}
                href={`/portal/${p.partyId}`}
                className="flex items-center justify-between gap-4 bg-card rounded-xl border border-subtle p-5 hover:border-primary transition-colors"
              >
                <div className="flex items-center gap-3.5 min-w-0">
                  <div className="h-10 w-10 rounded-lg bg-indigo-soft text-primary flex items-center justify-center shrink-0">
                    <AppIcon icon={p.appIcon} className="h-5 w-5" />
                  </div>
                  <div className="min-w-0">
                    <h2 className="font-semibold text-base text-ink truncate">
                      {p.displayName}
                    </h2>
                    <p className="text-sm text-ink-muted mt-0.5 truncate">
                      {p.appName} &middot; {p.partyType}
                    </p>
                  </div>
                </div>
                <span className="inline-flex items-center text-sm font-medium text-primary shrink-0">
                  Open
                  <ArrowRight className="h-4 w-4 ml-1" />
                </span>
              </Link>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
