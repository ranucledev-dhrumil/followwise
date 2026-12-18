"use client";

import React, { useEffect, useState } from "react";
import { CheckCircle2, CreditCard, Layers, Sparkles } from "lucide-react";
import {
  createBillingCheckout,
  createBillingPortal,
  getBilling,
  toAppError,
  type BillingSummaryResponse,
} from "@/lib/api";
import { Button } from "@/components/ui/button";

function isSafeRedirectUrl(url: string): boolean {
  return (
    url.startsWith("https://") ||
    url.startsWith("http://") ||
    url.startsWith("/")
  );
}

type WorkspaceBillingCardProps = {
  workspaceId: string;
  onNavigate?: (url: string) => void;
};

export function WorkspaceBillingCard({
  workspaceId,
  onNavigate,
}: WorkspaceBillingCardProps) {
  const [billing, setBilling] = useState<BillingSummaryResponse | null>(null);
  const [pending, setPending] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    if (!workspaceId || typeof getBilling !== "function") return;
    Promise.resolve(getBilling(workspaceId))
      .then((res) => {
        if (active) setBilling(res);
      })
      .catch(() => {
        // Non-blocking on initial mount when billing is unavailable or unmocked
      });
    return () => {
      active = false;
    };
  }, [workspaceId]);

  if (!billing) {
    return null;
  }

  const navigateTo = (url: string) => {
    if (!isSafeRedirectUrl(url)) {
      setActionError("Invalid billing redirect URL.");
      return;
    }
    if (onNavigate) {
      onNavigate(url);
    } else {
      window.location.assign(url);
    }
  };

  const handleUpgrade = async () => {
    setPending(true);
    setActionError(null);
    try {
      const res = await createBillingCheckout(workspaceId);
      navigateTo(res.url);
    } catch (err) {
      setActionError(toAppError(err).message);
    } finally {
      setPending(false);
    }
  };

  const handlePortal = async () => {
    setPending(true);
    setActionError(null);
    try {
      const res = await createBillingPortal(workspaceId);
      navigateTo(res.url);
    } catch (err) {
      setActionError(toAppError(err).message);
    } finally {
      setPending(false);
    }
  };

  const isPro = billing.planTier === "PRO";

  return (
    <section
      aria-labelledby="workspace-billing-heading"
      className="rounded-lg border border-subtle bg-card p-6 space-y-4"
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="space-y-1">
          <div className="flex items-center gap-2.5">
            <h2
              id="workspace-billing-heading"
              className="text-base font-semibold text-ink"
            >
              Plan &amp; Billing
            </h2>
            {isPro ? (
              <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 border border-emerald-200 px-2.5 py-0.5 text-xs font-medium text-[#1E7A46] dark:text-emerald-400 dark:bg-emerald-500/15 dark:border-emerald-500/30 dark:text-emerald-300">
                <CheckCircle2 className="h-3.5 w-3.5" />
                Pro
              </span>
            ) : (
              <span className="inline-flex items-center gap-1 rounded-full bg-surface border border-subtle px-2.5 py-0.5 text-xs font-medium text-ink-muted">
                <Layers className="h-3.5 w-3.5" />
                Free
              </span>
            )}
          </div>
          <p className="text-sm text-ink-muted">
            Apps used: {billing.activeAppsCount} / {billing.maxActiveApps}
            {" · "}
            Billing status: {billing.billingStatus}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          {!isPro && (
            <Button
              type="button"
              disabled={pending}
              onClick={() => void handleUpgrade()}
              className="min-h-[44px] h-11 bg-primary hover:bg-indigo-hover text-primary-foreground"
            >
              <Sparkles className="h-4 w-4 mr-1.5" />
              {pending ? "Redirecting..." : "Upgrade to Pro"}
            </Button>
          )}
          {billing.portalAvailable && (
            <Button
              type="button"
              variant="outline"
              disabled={pending}
              onClick={() => void handlePortal()}
              className="min-h-[44px] h-11"
            >
              <CreditCard className="h-4 w-4 mr-1.5" />
              Manage billing
            </Button>
          )}
        </div>
      </div>

      {actionError && (
        <p role="alert" className="text-sm text-destructive">
          {actionError}
        </p>
      )}
    </section>
  );
}
