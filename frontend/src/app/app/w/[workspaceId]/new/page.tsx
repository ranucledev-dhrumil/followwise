"use client";

import React, { useEffect, useState, useCallback } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import {
  createApp,
  getMe,
  listTemplates,
  toAppError,
  type MeResponse,
  type TemplateSummary,
} from "@/lib/api";
import { getBrowserTimeZone, getSupportedTimeZones, isValidTimeZone } from "@/lib/timezone";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import { ErrorState } from "@/components/shared/ErrorState";
import { AiInterviewPanel } from "@/components/shared/AiInterviewPanel";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { AlertTriangle } from "lucide-react";

const TEMPLATE_DESCRIPTIONS: Record<string, string> = {
  "rental-property-manager":
    "Rental Property Manager: track rent, late fees and tenants",
  "client-document-tracker":
    "Client Document Tracker: collect and track documents from clients",
  "tutor-class-manager":
    "Tutor / Class Manager: track students, class groups, monthly tuition, and enrollment documents",
};

function validateAppName(name: string): string | null {
  if (name.length < 1 || name.length > 100) {
    return "App name must be between 1 and 100 characters.";
  }
  if (/[\u0000-\u001F\u007F<>]/.test(name)) {
    return "App name cannot contain control characters or angle brackets (< >).";
  }
  return null;
}

export default function NewAppPage() {
  const params = useParams<{ workspaceId: string }>();
  const workspaceId = params?.workspaceId ?? "";
  const router = useRouter();

  const [me, setMe] = useState<MeResponse | null>(null);
  const [templates, setTemplates] = useState<TemplateSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [notFound, setNotFound] = useState(false);

  const [selectedTemplate, setSelectedTemplate] = useState<string>("");
  const [mode, setMode] = useState<"template" | "ai">("template");
  const [name, setName] = useState("");
  const [timezoneOptions] = useState<string[]>(() => {
    const zones = getSupportedTimeZones();
    const browserTz = getBrowserTimeZone();
    return zones.includes(browserTz) ? zones : [browserTz, ...zones];
  });
  const [timezone, setTimezone] = useState<string>(() => getBrowserTimeZone());

  const [validationError, setValidationError] = useState<string | null>(null);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [appLimitReached, setAppLimitReached] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const loadData = useCallback(async () => {
    if (!workspaceId) return;
    try {
      const [meData, tplData] = await Promise.all([getMe(), listTemplates()]);
      setMe(meData);
      setTemplates(tplData);
      if (tplData.length > 0) {
        setSelectedTemplate((prev) => prev || tplData[0].key);
      }
      const wsExists = meData.workspaces.some(
        (w) => w.workspaceId === workspaceId
      );
      if (!wsExists) {
        setNotFound(true);
      }
    } catch (err) {
      const appErr = toAppError(err);
      if (appErr.status === 404) {
        setNotFound(true);
      } else {
        setLoadError(appErr.message);
      }
    } finally {
      setLoading(false);
    }
  }, [workspaceId]);

  const handleRetry = () => {
    setLoading(true);
    setLoadError(null);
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

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setValidationError(null);
    setSubmitError(null);

    if (!selectedTemplate) {
      setValidationError("Please select a template.");
      return;
    }

    const nameErr = validateAppName(name);
    if (nameErr) {
      setValidationError(nameErr);
      return;
    }

    if (!isValidTimeZone(timezone)) {
      setValidationError("Please choose a valid time zone.");
      return;
    }

    setSubmitting(true);
    setAppLimitReached(false);
    try {
      const created = await createApp(workspaceId, {
        templateKey: selectedTemplate,
        name,
        timezone,
      });
      router.push(`/app/w/${workspaceId}/apps/${created.id}`);
    } catch (err) {
      const appErr = toAppError(err);
      setSubmitError(appErr.message);
      setAppLimitReached(
        appErr.status === 409 && appErr.type === "limit_exceeded"
      );
      setSubmitting(false);
    }
  };

  if (loading) {
    return (
      <div className="max-w-[760px] mx-auto p-6 space-y-6">
        <Skeleton className="h-8 w-48" />
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <Skeleton className="h-28 w-full" />
          <Skeleton className="h-28 w-full" />
        </div>
        <Skeleton className="h-40 w-full" />
      </div>
    );
  }

  if (notFound) {
    return (
      <div className="max-w-[760px] mx-auto p-6 space-y-4">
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

  if (loadError) {
    return (
      <div className="max-w-[760px] mx-auto p-6">
        <ErrorState message={loadError} onRetry={handleRetry} />
      </div>
    );
  }

  if (!isOwner) {
    return (
      <div className="max-w-[760px] mx-auto p-6 space-y-4">
        <ErrorState
          title="No access"
          message="You don't have access to this resource."
        />
        <Link
          href={`/app/w/${workspaceId}`}
          className="inline-flex items-center text-sm font-medium text-[#2F4BC0] hover:underline"
        >
          Back to apps
        </Link>
      </div>
    );
  }

  return (
    <div className="max-w-[760px] mx-auto p-6 space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-[#1B1F27] tracking-tight">
            Create an app
          </h1>
          <p className="text-sm text-[#5B6472] mt-1">
            Choose a template and name your app.
          </p>
        </div>
        <Link
          href={`/app/w/${workspaceId}`}
          className="text-sm font-medium text-[#2F4BC0] hover:underline"
        >
          Back to apps
        </Link>
      </div>

      <div className="flex flex-wrap gap-2" role="group" aria-label="Creation mode">
        <Button
          type="button"
          variant={mode === "template" ? "default" : "outline"}
          aria-pressed={mode === "template"}
          onClick={() => setMode("template")}
          className={`min-h-[44px] h-11 ${
            mode === "template"
              ? "bg-[#2F4BC0] hover:bg-[#253ca0] text-white"
              : ""
          }`}
        >
          Choose a template
        </Button>
        <Button
          type="button"
          variant={mode === "ai" ? "default" : "outline"}
          aria-pressed={mode === "ai"}
          onClick={() => setMode("ai")}
          className={`min-h-[44px] h-11 ${
            mode === "ai" ? "bg-[#2F4BC0] hover:bg-[#253ca0] text-white" : ""
          }`}
        >
          Describe your business (AI)
        </Button>
      </div>

      {mode === "ai" ? (
        <AiInterviewPanel
          workspaceId={workspaceId}
          timezoneOptions={timezoneOptions}
          defaultTimezone={timezone}
        />
      ) : (
        <form onSubmit={handleSubmit} className="space-y-6">
        <div className="space-y-3">
          <Label>Template</Label>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {templates.map((tpl) => {
              const selected = selectedTemplate === tpl.key;
              return (
                <button
                  key={tpl.key}
                  type="button"
                  onClick={() => setSelectedTemplate(tpl.key)}
                  aria-pressed={selected}
                  className={`text-left rounded-lg border p-4 transition-colors bg-white ${
                    selected
                      ? "border-[#2F4BC0] ring-2 ring-[#2F4BC0]/20"
                      : "border-[#E2E5EA] hover:border-[#2F4BC0]/50"
                  }`}
                >
                  <div className="font-semibold text-base text-[#1B1F27]">
                    {tpl.name}
                  </div>
                  <p className="text-sm text-[#5B6472] mt-1">
                    {TEMPLATE_DESCRIPTIONS[tpl.key] ?? tpl.name}
                  </p>
                </button>
              );
            })}
          </div>
        </div>

        <div className="bg-white rounded-lg border border-[#E2E5EA] p-6 space-y-4">
          <div className="space-y-2">
            <Label htmlFor="app-name">App name</Label>
            <Input
              id="app-name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. Oak Street Rentals"
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="app-timezone">Time zone</Label>
            <select
              id="app-timezone"
              value={timezone}
              onChange={(e) => setTimezone(e.target.value)}
              className="w-full h-11 rounded-md border border-[#E2E5EA] bg-white px-3 text-sm text-[#1B1F27]"
            >
              {timezoneOptions.map((tz) => (
                <option key={tz} value={tz}>
                  {tz}
                </option>
              ))}
            </select>
          </div>

          {validationError && (
            <Alert variant="destructive" role="alert">
              <AlertTriangle className="h-4 w-4" />
              <AlertDescription>{validationError}</AlertDescription>
            </Alert>
          )}

          {submitError && (
            <Alert variant="destructive" role="alert">
              <AlertTriangle className="h-4 w-4" />
              <AlertDescription className="space-y-1">
                <div>{submitError}</div>
                {appLimitReached && (
                  <div>
                    <Link
                      href={`/app/w/${workspaceId}`}
                      className="font-medium underline text-[#2F4BC0]"
                    >
                      Upgrade to Pro on workspace billing
                    </Link>
                  </div>
                )}
              </AlertDescription>
            </Alert>
          )}

          <Button
            type="submit"
            disabled={submitting}
            className="min-h-[44px] h-11 bg-[#2F4BC0] hover:bg-[#253ca0] text-white"
          >
            {submitting ? "Creating..." : "Create app"}
          </Button>
        </div>
      </form>
      )}
    </div>
  );
}
