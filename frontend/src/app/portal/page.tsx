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
    <div className="min-h-screen bg-[#F6F7F9]">
      <div className="max-w-[760px] mx-auto p-6 space-y-6">
        <header className="flex items-center justify-between gap-4 border-b border-[#E2E5EA] pb-4">
          <Link
            href="/portal"
            className="text-xl font-semibold text-[#2F4BC0] tracking-tight"
          >
            FollowWise Portal
          </Link>
          <Button
            type="button"
            variant="ghost"
            disabled={signingOut}
            onClick={() => void handleSignOut()}
            className="text-[#5B6472] hover:text-[#B42318] min-h-[44px] h-11"
          >
            <LogOut className="h-4 w-4 mr-1.5" />
            Sign out
          </Button>
        </header>

        <div>
          <h1 className="text-2xl font-bold text-[#1B1F27] tracking-tight">
            Your portal
          </h1>
          <p className="text-sm text-[#5B6472] mt-1">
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
                className="flex items-center justify-between gap-4 bg-white rounded-lg border border-[#E2E5EA] p-5 hover:border-[#2F4BC0] transition-colors"
              >
                <div>
                  <h2 className="font-semibold text-base text-[#1B1F27]">
                    {p.displayName}
                  </h2>
                  <p className="text-sm text-[#5B6472] mt-0.5">
                    {p.appName} &middot; {p.partyType}
                  </p>
                </div>
                <span className="inline-flex items-center text-sm font-medium text-[#2F4BC0]">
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
