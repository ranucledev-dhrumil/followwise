"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { setToken } from "@/lib/api";
import { validateEmail, validatePassword } from "@/lib/validation";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { AlertCircle } from "lucide-react";

export default function RegisterPage() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [workspaceName, setWorkspaceName] = useState("");
  const [inviteCode, setInviteCode] = useState("");
  const [termsAccepted, setTermsAccepted] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    const emailErr = validateEmail(email);
    if (emailErr) {
      setError(emailErr);
      return;
    }

    const passwordErr = validatePassword(password);
    if (passwordErr) {
      setError(passwordErr);
      return;
    }

    if (!termsAccepted) {
      setError("Please accept the Terms of Service and Privacy Policy.");
      return;
    }

    setLoading(true);
    try {
      const res = await fetch("/api/auth/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: email.trim().toLowerCase(),
          password,
          workspaceName: workspaceName.trim() || undefined,
          inviteCode: inviteCode.trim() || undefined,
          termsAccepted: true,
          termsVersion: "2026-12",
        }),
      });

      if (!res.ok) {
        let detail = "Registration failed. Please try again.";
        try {
          const errData = await res.json();
          if (errData?.detail) detail = errData.detail;
          else if (errData?.title) detail = errData.title;
        } catch {
          // ignore json parse error
        }
        setError(detail);
        return;
      }

      const data = await res.json();
      setToken(data.accessToken);
      router.push("/app");
    } catch {
      setError("The server is waking up, please try again.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div>
      <h1 className="text-xl font-semibold text-foreground text-center mb-6">
        Create your account
      </h1>

      {error && (
        <Alert variant="destructive" className="mb-4">
          <AlertCircle className="h-4 w-4" />
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      )}

      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <Label htmlFor="email" className="block text-sm font-medium text-foreground mb-1">
            Email address <span className="text-red-500">*</span>
          </Label>
          <Input
            id="email"
            type="email"
            autoComplete="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className="min-h-[44px] h-11"
          />
        </div>

        <div>
          <Label htmlFor="password" className="block text-sm font-medium text-foreground mb-1">
            Password <span className="text-red-500">*</span>
          </Label>
          <Input
            id="password"
            type="password"
            autoComplete="new-password"
            required
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            className="min-h-[44px] h-11"
          />
          <p className="text-xs text-muted-foreground mt-1">
            10 to 72 characters (UTF-8 bytes)
          </p>
        </div>

        <div>
          <Label htmlFor="workspaceName" className="block text-sm font-medium text-foreground mb-1">
            Workspace name (optional)
          </Label>
          <Input
            id="workspaceName"
            type="text"
            placeholder="My Business"
            value={workspaceName}
            onChange={(e) => setWorkspaceName(e.target.value)}
            className="min-h-[44px] h-11"
          />
        </div>

        <div>
          <Label htmlFor="inviteCode" className="block text-sm font-medium text-foreground mb-1">
            Invite code (optional)
          </Label>
          <Input
            id="inviteCode"
            name="inviteCode"
            type="text"
            autoComplete="off"
            placeholder="Beta invite code"
            value={inviteCode}
            onChange={(e) => setInviteCode(e.target.value)}
            className="min-h-[44px] h-11"
          />
        </div>

        <div className="flex items-start gap-2 pt-1">
          <input
            id="termsAccepted"
            name="termsAccepted"
            type="checkbox"
            required
            checked={termsAccepted}
            onChange={(e) => setTermsAccepted(e.target.checked)}
            className="mt-1 h-4 w-4 rounded border-border text-primary focus:ring-ring"
          />
          <Label htmlFor="termsAccepted" className="text-xs text-muted-foreground leading-snug font-normal">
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

        <Button
          type="submit"
          disabled={loading}
          className="w-full min-h-[44px] h-11 bg-primary hover:bg-indigo-hover text-primary-foreground"
        >
          {loading ? "Creating account..." : "Sign up"}
        </Button>
      </form>

      <p className="text-center text-sm text-muted-foreground mt-6">
        Already have an account?{" "}
        <Link href="/login" className="text-primary hover:underline font-medium">
          Sign in
        </Link>
      </p>
    </div>
  );
}
