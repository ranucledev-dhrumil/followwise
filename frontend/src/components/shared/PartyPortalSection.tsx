"use client";

import React, { useCallback, useEffect, useState } from "react";
import { CheckCircle2, Clock, Mail, ShieldOff } from "lucide-react";
import {
  getPartyPortalStatus,
  invitePartyToPortal,
  revokePartyPortalAccess,
  toAppError,
  type PortalStatusResponse,
  type WorkspaceRole,
} from "@/lib/api";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";

export interface PartyPortalSectionProps {
  workspaceId: string;
  appId: string;
  partyId: string;
  workspaceRole: WorkspaceRole | null;
}

export function PartyPortalSection({
  workspaceId,
  appId,
  partyId,
  workspaceRole,
}: PartyPortalSectionProps) {
  const isOwner = workspaceRole === "OWNER";
  const [status, setStatus] = useState<PortalStatusResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [emailInput, setEmailInput] = useState("");
  const [pending, setPending] = useState(false);
  const [confirmRevoke, setConfirmRevoke] = useState(false);
  const [actionMessage, setActionMessage] = useState<string | null>(null);

  const loadStatus = useCallback(async () => {
    if (!workspaceId || !appId || !partyId) return;
    try {
      const res = await getPartyPortalStatus(workspaceId, appId, partyId);
      setStatus(res);
      setError(null);
    } catch (err) {
      setError(toAppError(err).message);
    } finally {
      setLoading(false);
    }
  }, [workspaceId, appId, partyId]);

  useEffect(() => {
    let active = true;
    async function run() {
      if (active) {
        await loadStatus();
      }
    }
    void run();
    return () => {
      active = false;
    };
  }, [loadStatus]);

  const handleInvite = async (e: React.FormEvent) => {
    e.preventDefault();
    setPending(true);
    setError(null);
    setActionMessage(null);
    try {
      const res = await invitePartyToPortal(
        workspaceId,
        appId,
        partyId,
        emailInput.trim() || undefined
      );
      setEmailInput("");
      setActionMessage(`Portal invite queued for ${res.emailMasked}.`);
      await loadStatus();
    } catch (err) {
      setError(toAppError(err).message);
    } finally {
      setPending(false);
    }
  };

  const handleRevoke = async () => {
    setPending(true);
    setError(null);
    setActionMessage(null);
    try {
      await revokePartyPortalAccess(workspaceId, appId, partyId);
      setConfirmRevoke(false);
      setActionMessage("Portal access revoked.");
      await loadStatus();
    } catch (err) {
      setError(toAppError(err).message);
    } finally {
      setPending(false);
    }
  };

  return (
    <section
      aria-label="Portal access"
      className="bg-card rounded-lg border border-subtle p-6 space-y-4"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <h2 className="text-lg font-semibold text-ink">
              Portal access
            </h2>
            {!loading && status && (
              status.linked ? (
                <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 border border-emerald-200 px-2.5 py-0.5 text-xs font-medium text-[#1E7A46] dark:bg-emerald-500/15 dark:border-emerald-500/30 dark:text-emerald-300">
                  <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                  Linked
                </span>
              ) : status.pendingInvite ? (
                <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 border border-amber-200 px-2.5 py-0.5 text-xs font-medium text-[#9A6200] dark:bg-amber-500/15 dark:border-amber-500/30 dark:text-amber-300">
                  <Clock className="h-3.5 w-3.5" aria-hidden="true" />
                  Pending invite
                </span>
              ) : (
                <span className="inline-flex items-center gap-1 rounded-full bg-surface border border-subtle px-2.5 py-0.5 text-xs font-medium text-ink-muted">
                  <ShieldOff className="h-3.5 w-3.5" aria-hidden="true" />
                  Not invited
                </span>
              )
            )}
          </div>
          <p className="text-sm text-ink-muted">
            {status?.linked
              ? "This person can sign in to view their own balance and upload requested documents."
              : status?.pendingInvite
                ? `Invite pending for ${status.invitedEmailMasked ?? "recipient"}.`
                : "Invite this person to view their charges and upload documents."}
          </p>
        </div>
      </div>

      {loading && <Skeleton className="h-11 w-full" />}

      {error && (
        <Alert variant="destructive" role="alert">
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      )}

      {actionMessage && (
        <p role="status" className="text-sm text-[#1E7A46] dark:text-emerald-400">
          {actionMessage}
        </p>
      )}

      {!loading && isOwner && (
        <div className="space-y-4">
          {!status?.linked && (
            <form
              onSubmit={(e) => void handleInvite(e)}
              className="flex flex-col sm:flex-row sm:items-end gap-3"
            >
              <div className="flex-1">
                <Label
                  htmlFor="portal-invite-email"
                  className="block text-sm font-medium text-ink mb-1"
                >
                  Invite email (optional)
                </Label>
                <Input
                  id="portal-invite-email"
                  type="email"
                  value={emailInput}
                  onChange={(e) => setEmailInput(e.target.value)}
                  placeholder="Defaults to person's email"
                  disabled={pending}
                  className="min-h-[44px] h-11"
                />
              </div>
              <Button
                type="submit"
                disabled={pending}
                className="min-h-[44px] h-11 bg-primary hover:bg-indigo-hover text-primary-foreground"
              >
                <Mail className="h-4 w-4 mr-1.5" />
                {pending
                  ? "Sending..."
                  : status?.pendingInvite
                    ? "Resend portal invite"
                    : "Send portal invite"}
              </Button>
            </form>
          )}

          {(status?.linked || status?.pendingInvite) && (
            <div>
              {!confirmRevoke ? (
                <Button
                  type="button"
                  variant="outline"
                  disabled={pending}
                  onClick={() => setConfirmRevoke(true)}
                  className="min-h-[44px] h-11 text-destructive border-destructive/30 hover:bg-destructive/10"
                >
                  Revoke portal access
                </Button>
              ) : (
                <div className="flex flex-wrap items-center gap-3 rounded-md border border-destructive/30 bg-destructive/10 p-3">
                  <span className="text-sm text-ink">
                    Revoke portal access for this person?
                  </span>
                  <Button
                    type="button"
                    disabled={pending}
                    onClick={() => void handleRevoke()}
                    className="min-h-[44px] h-11 bg-destructive hover:bg-destructive/90 text-destructive-foreground"
                  >
                    {pending ? "Revoking..." : "Confirm revoke"}
                  </Button>
                  <Button
                    type="button"
                    variant="ghost"
                    disabled={pending}
                    onClick={() => setConfirmRevoke(false)}
                    className="min-h-[44px] h-11"
                  >
                    Cancel
                  </Button>
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </section>
  );
}
