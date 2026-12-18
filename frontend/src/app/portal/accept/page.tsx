"use client";

import React, { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { AlertCircle } from "lucide-react";
import {
  acceptPortalInvite,
  inspectPortalInvite,
  setToken,
  toAppError,
  type PortalInviteInfoResponse,
} from "@/lib/api";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";

function PortalAcceptContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const token = searchParams?.get("token")?.trim() ?? "";

  const [info, setInfo] = useState<PortalInviteInfoResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [password, setPassword] = useState("");
  const [termsAccepted, setTermsAccepted] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    async function load() {
      if (!token) {
        setLoadError("Invite token is missing or invalid.");
        setLoading(false);
        return;
      }
      try {
        const res = await inspectPortalInvite(token);
        if (active) {
          setInfo(res);
          setLoadError(null);
        }
      } catch (err) {
        if (active) {
          setLoadError(toAppError(err).message);
        }
      } finally {
        if (active) {
          setLoading(false);
        }
      }
    }
    void load();
    return () => {
      active = false;
    };
  }, [token]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitError(null);

    if (info && !info.existingAccount) {
      if (password.length < 12) {
        setSubmitError("Password must be at least 12 characters.");
        return;
      }
      if (!termsAccepted) {
        setSubmitError("Please accept the Terms of Service and Privacy Policy.");
        return;
      }
    }

    setSubmitting(true);
    try {
      const auth = await acceptPortalInvite({
        token,
        password: info && !info.existingAccount ? password : undefined,
        termsAccepted: info && !info.existingAccount ? true : undefined,
      });
      setToken(auth.accessToken);
      router.push("/portal");
    } catch (err) {
      setSubmitError(toAppError(err).message);
      setSubmitting(false);
    }
  };

  if (loading) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-8 w-48 mx-auto" />
        <Skeleton className="h-28 w-full" />
      </div>
    );
  }

  if (loadError || !info) {
    return (
      <div className="space-y-4">
        <h1 className="text-xl font-semibold text-ink text-center">
          Portal invite unavailable
        </h1>
        <Alert variant="destructive" role="alert">
          <AlertCircle className="h-4 w-4" />
          <AlertDescription>
            {loadError || "This invite link is invalid or has expired."}
          </AlertDescription>
        </Alert>
        <p className="text-center text-sm text-ink-muted">
          Ask your account manager to send a new portal invite, or{" "}
          <Link href="/login" className="text-primary hover:underline font-medium">
            sign in
          </Link>
          .
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <div className="text-center space-y-1">
        <h1 className="text-xl font-semibold text-ink">
          Accept portal invite
        </h1>
        <p className="text-sm text-ink-muted">
          <strong>{info.appName}</strong> invited{" "}
          <strong>{info.partyDisplayName}</strong> ({info.emailMasked})
        </p>
      </div>

      {submitError && (
        <Alert variant="destructive" role="alert">
          <AlertCircle className="h-4 w-4" />
          <AlertDescription>{submitError}</AlertDescription>
        </Alert>
      )}

      <form onSubmit={(e) => void handleSubmit(e)} className="space-y-4">
        {!info.existingAccount ? (
          <>
            <div>
              <Label
                htmlFor="portal-password"
                className="block text-sm font-medium text-ink mb-1"
              >
                Create password <span className="text-red-500">*</span>
              </Label>
              <Input
                id="portal-password"
                type="password"
                autoComplete="new-password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                disabled={submitting}
                className="min-h-[44px] h-11"
              />
              <p className="text-xs text-ink-muted mt-1">
                At least 12 characters.
              </p>
            </div>

            <div className="flex items-start gap-2 pt-1">
              <input
                id="portal-terms"
                type="checkbox"
                checked={termsAccepted}
                onChange={(e) => setTermsAccepted(e.target.checked)}
                disabled={submitting}
                className="mt-1 h-4 w-4 rounded border-subtle text-primary focus:ring-[#2F4BC0]"
              />
              <Label
                htmlFor="portal-terms"
                className="text-xs text-ink-muted leading-snug font-normal"
              >
                I agree to the{" "}
                <Link href="/terms" className="text-primary hover:underline">
                  Terms of Service
                </Link>{" "}
                and{" "}
                <Link href="/privacy" className="text-primary hover:underline">
                  Privacy Policy
                </Link>
                .
              </Label>
            </div>
          </>
        ) : (
          <p className="text-sm text-ink-muted bg-surface border border-subtle rounded-md p-3">
            An account already exists for {info.emailMasked}. Click below to link
            this portal to your account.
          </p>
        )}

        <Button
          type="submit"
          disabled={submitting}
          className="w-full min-h-[44px] h-11 bg-primary hover:bg-indigo-hover text-primary-foreground"
        >
          {submitting ? "Activating..." : "Continue to portal"}
        </Button>
      </form>
    </div>
  );
}

export default function PortalAcceptPage() {
  return (
    <div className="min-h-screen bg-surface flex flex-col items-center justify-center p-4">
      <div className="w-full max-w-md bg-card rounded-lg border border-subtle p-6 sm:p-8 space-y-6">
        <div className="text-center">
          <Link
            href="/"
            className="text-xl font-semibold text-primary tracking-tight"
          >
            FollowWise
          </Link>
        </div>
        <Suspense
          fallback={
            <div className="space-y-4">
              <Skeleton className="h-8 w-48 mx-auto" />
              <Skeleton className="h-28 w-full" />
            </div>
          }
        >
          <PortalAcceptContent />
        </Suspense>
      </div>
    </div>
  );
}
