"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AlertTriangle, Info, Sparkles } from "lucide-react";
import {
  createCustomApp,
  previewAiInterview,
  toAppError,
  type AiInterviewResponse,
} from "@/lib/api";
import { isValidTimeZone } from "@/lib/timezone";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { APP_ICON_OPTIONS, AppIcon } from "@/components/shared/AppIcon";

function validateAppName(name: string): string | null {
  if (name.length < 1 || name.length > 100) {
    return "App name must be between 1 and 100 characters.";
  }
  if (/[\u0000-\u001F\u007F<>]/.test(name)) {
    return "App name cannot contain control characters or angle brackets (< >).";
  }
  return null;
}

function readBlockLabels(
  definition: Record<string, unknown>,
  key: string
): string[] {
  const raw = definition[key];
  if (!Array.isArray(raw)) return [];
  return raw
    .map((item) => {
      if (item && typeof item === "object") {
        const obj = item as Record<string, unknown>;
        if (typeof obj.label === "string" && obj.label.trim()) return obj.label;
        if (typeof obj.type === "string" && obj.type.trim()) return obj.type;
        if (typeof obj.id === "string" && obj.id.trim()) return obj.id;
      }
      return null;
    })
    .filter((v): v is string => v !== null);
}

type AiInterviewPanelProps = {
  workspaceId: string;
  timezoneOptions: string[];
  defaultTimezone: string;
};

export function AiInterviewPanel({
  workspaceId,
  timezoneOptions,
  defaultTimezone,
}: AiInterviewPanelProps) {
  const router = useRouter();

  const [businessDescription, setBusinessDescription] = useState("");
  const [preview, setPreview] = useState<AiInterviewResponse | null>(null);
  const [answers, setAnswers] = useState<string[]>([]);
  const [appName, setAppName] = useState("");
  const [selectedIcon, setSelectedIcon] = useState<string>("sparkles");
  const [iconTouched, setIconTouched] = useState(false);
  const [timezone, setTimezone] = useState(defaultTimezone);

  const [generating, setGenerating] = useState(false);
  const [creating, setCreating] = useState(false);
  const [previewError, setPreviewError] = useState<string | null>(null);
  const [stubNotice, setStubNotice] = useState(false);
  const [createError, setCreateError] = useState<string | null>(null);
  const [appLimitReached, setAppLimitReached] = useState(false);

  const runInterview = async (isRefine: boolean) => {
    const trimmed = businessDescription.trim();
    if (trimmed.length < 1 || trimmed.length > 4000) {
      setPreviewError(
        "Business description must be between 1 and 4000 characters."
      );
      return;
    }

    setGenerating(true);
    setPreviewError(null);
    setStubNotice(false);
    setCreateError(null);
    setAppLimitReached(false);

    try {
      const res = await previewAiInterview(workspaceId, {
        businessDescription: trimmed,
        ...(isRefine
          ? {
              answers: answers.map((a) => a.trim()).filter(Boolean),
              currentDefinition: preview?.definition,
            }
          : {}),
      });
      if (res.provider === "stub") {
        setPreview(null);
        setStubNotice(true);
        return;
      }
      setPreview(res);
      setAnswers(res.followUpQuestions.map(() => ""));
      const defName = res.definition?.name;
      if (typeof defName === "string" && defName.trim()) {
        setAppName(defName.trim());
      }
      const defIcon = res.definition?.icon;
      if (typeof defIcon === "string" && defIcon.trim()) {
        setSelectedIcon(defIcon.trim());
        setIconTouched(true);
      } else {
        setIconTouched(false);
      }
    } catch (err) {
      setPreviewError(toAppError(err).message);
    } finally {
      setGenerating(false);
    }
  };

  const handleCreateFromPreview = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!preview) return;
    setCreateError(null);
    setAppLimitReached(false);

    const nameErr = validateAppName(appName);
    if (nameErr) {
      setCreateError(nameErr);
      return;
    }
    if (!isValidTimeZone(timezone)) {
      setCreateError("Please choose a valid time zone.");
      return;
    }

    setCreating(true);
    try {
      const nextDefinition = iconTouched
        ? {
            ...preview.definition,
            icon: selectedIcon,
          }
        : preview.definition;
      const created = await createCustomApp(workspaceId, {
        name: appName,
        timezone,
        definition: nextDefinition,
      });
      router.push(`/app/w/${workspaceId}/apps/${created.id}`);
    } catch (err) {
      const appErr = toAppError(err);
      setCreateError(appErr.message);
      setAppLimitReached(
        appErr.status === 409 && appErr.type === "limit_exceeded"
      );
      setCreating(false);
    }
  };

  const partyTypes = preview
    ? readBlockLabels(preview.definition, "partyTypes")
    : [];
  const recordTypes = preview
    ? readBlockLabels(preview.definition, "recordTypes")
    : [];
  const chargeSchedules = preview
    ? readBlockLabels(preview.definition, "chargeSchedules")
    : [];
  const documentChecklists = preview
    ? readBlockLabels(preview.definition, "documentChecklists")
    : [];
  const reminderRules = preview
    ? readBlockLabels(preview.definition, "reminderRules")
    : [];
  const widgets = preview
    ? readBlockLabels(preview.definition, "widgets")
    : [];

  return (
    <div className="space-y-6">
      <div className="bg-white rounded-lg border border-[#E2E5EA] p-6 space-y-4">
        <div className="space-y-2">
          <Label htmlFor="ai-business-description">
            Describe your business
          </Label>
          <textarea
            id="ai-business-description"
            rows={4}
            maxLength={4000}
            value={businessDescription}
            onChange={(e) => setBusinessDescription(e.target.value)}
            placeholder="e.g. I run a piano tutoring studio with 30 students, monthly tuition, and enrollment waivers."
            className="w-full rounded-md border border-[#E2E5EA] bg-white px-3 py-2 text-sm text-[#1B1F27] focus:outline-none focus:ring-2 focus:ring-[#2F4BC0]/30"
          />
        </div>

        {previewError && (
          <Alert variant="destructive" role="alert">
            <AlertTriangle className="h-4 w-4" />
            <AlertDescription>{previewError}</AlertDescription>
          </Alert>
        )}

        {stubNotice && (
          <Alert role="status">
            <Info className="h-4 w-4" />
            <AlertDescription>
              No AI provider is configured right now. We will be back with this
              feature later — please choose one of the starter templates in the
              meantime.
            </AlertDescription>
          </Alert>
        )}

        <Button
          type="button"
          disabled={generating || creating}
          onClick={() => void runInterview(false)}
          className="min-h-[44px] h-11 bg-[#2F4BC0] hover:bg-[#253ca0] text-white"
        >
          <Sparkles className="h-4 w-4 mr-1.5" />
          {generating ? "Generating preview..." : "Generate preview"}
        </Button>
      </div>

      {preview && (
        <div className="space-y-6">
          {preview.usedFallback && (
            <Alert role="status">
              <Info className="h-4 w-4" />
              <AlertDescription>
                We matched your business to a starter template because the AI
                output needed adjustments.
              </AlertDescription>
            </Alert>
          )}

          <section
            aria-label="Proposed app structure"
            className="bg-white rounded-lg border border-[#E2E5EA] p-6 space-y-4"
          >
            <h2 className="text-base font-semibold text-[#1B1F27]">
              Proposed app structure
            </h2>
            <dl className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm">
              <div>
                <dt className="font-medium text-[#5B6472]">People types</dt>
                <dd className="text-[#1B1F27]">
                  {partyTypes.length > 0 ? partyTypes.join(", ") : "None"}
                </dd>
              </div>
              <div>
                <dt className="font-medium text-[#5B6472]">Record types</dt>
                <dd className="text-[#1B1F27]">
                  {recordTypes.length > 0 ? recordTypes.join(", ") : "None"}
                </dd>
              </div>
              <div>
                <dt className="font-medium text-[#5B6472]">Charge schedules</dt>
                <dd className="text-[#1B1F27]">
                  {chargeSchedules.length > 0
                    ? chargeSchedules.join(", ")
                    : "None"}
                </dd>
              </div>
              <div>
                <dt className="font-medium text-[#5B6472]">
                  Document checklists
                </dt>
                <dd className="text-[#1B1F27]">
                  {documentChecklists.length > 0
                    ? documentChecklists.join(", ")
                    : "None"}
                </dd>
              </div>
              <div>
                <dt className="font-medium text-[#5B6472]">Reminder rules</dt>
                <dd className="text-[#1B1F27]">
                  {reminderRules.length > 0 ? reminderRules.join(", ") : "None"}
                </dd>
              </div>
              <div>
                <dt className="font-medium text-[#5B6472]">
                  Dashboard widgets
                </dt>
                <dd className="text-[#1B1F27]">
                  {widgets.length > 0 ? widgets.join(", ") : "None"}
                </dd>
              </div>
            </dl>

            {preview.followUpQuestions.length > 0 && (
              <div className="pt-4 border-t border-[#E2E5EA] space-y-3">
                <h3 className="text-sm font-semibold text-[#1B1F27]">
                  Optional follow-up questions
                </h3>
                {preview.followUpQuestions.map((question, idx) => (
                  <div key={idx} className="space-y-1.5">
                    <Label htmlFor={`ai-answer-${idx}`}>{question}</Label>
                    <Input
                      id={`ai-answer-${idx}`}
                      value={answers[idx] ?? ""}
                      onChange={(e) => {
                        const next = [...answers];
                        next[idx] = e.target.value;
                        setAnswers(next);
                      }}
                    />
                  </div>
                ))}
                <Button
                  type="button"
                  variant="outline"
                  disabled={generating || creating}
                  onClick={() => void runInterview(true)}
                  className="min-h-[44px] h-11"
                >
                  {generating ? "Refining..." : "Refine preview"}
                </Button>
              </div>
            )}
          </section>

          <form
            onSubmit={(e) => void handleCreateFromPreview(e)}
            className="bg-white rounded-lg border border-[#E2E5EA] p-6 space-y-4"
          >
            <div className="space-y-2">
              <Label htmlFor="ai-app-name">App name</Label>
              <Input
                id="ai-app-name"
                value={appName}
                onChange={(e) => setAppName(e.target.value)}
                placeholder="e.g. Harmony Piano Studio"
              />
            </div>

            <div className="space-y-2">
              <Label>App icon</Label>
              <div
                role="group"
                aria-label="App icon"
                className="grid grid-cols-5 sm:grid-cols-10 gap-2"
              >
                {APP_ICON_OPTIONS.map((opt) => {
                  const active = selectedIcon === opt.key;
                  return (
                    <button
                      key={opt.key}
                      type="button"
                      aria-label={opt.label}
                      aria-pressed={active}
                      title={opt.label}
                      onClick={() => {
                        setSelectedIcon(opt.key);
                        setIconTouched(true);
                      }}
                      className={`flex h-10 w-full items-center justify-center rounded-md border transition-colors ${
                        active
                          ? "border-primary bg-indigo-soft text-primary ring-2 ring-primary/20"
                          : "border-border bg-background text-muted-foreground hover:text-foreground hover:border-primary/50"
                      }`}
                    >
                      <AppIcon icon={opt.key} className="h-4 w-4" />
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="space-y-2">
              <Label htmlFor="ai-app-timezone">Time zone</Label>
              <select
                id="ai-app-timezone"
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

            {createError && (
              <Alert variant="destructive" role="alert">
                <AlertTriangle className="h-4 w-4" />
                <AlertDescription className="space-y-1">
                  <div>{createError}</div>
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
              disabled={creating || generating}
              className="min-h-[44px] h-11 bg-[#2F4BC0] hover:bg-[#253ca0] text-white"
            >
              {creating ? "Creating..." : "Create app from preview"}
            </Button>
          </form>
        </div>
      )}
    </div>
  );
}
