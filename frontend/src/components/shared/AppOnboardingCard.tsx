"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { Sparkles, X } from "lucide-react";
import {
  assignChecklist,
  createCharge,
  createParty,
  getForms,
  getMe,
  listParties,
  toAppError,
  type FormsResponse,
} from "@/lib/api";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";

export interface AppOnboardingCardProps {
  workspaceId: string;
  appId: string;
  onSeeded?: () => void | Promise<void>;
}

function buildSamplePartyData(
  partyTypeForm: FormsResponse["partyTypes"][number]
): Record<string, unknown> {
  const data: Record<string, unknown> = {};
  for (const field of partyTypeForm.fields ?? []) {
    const id = field.id;
    if (!id || field.hidden || field.readOnly) continue;
    if (!field.required && id !== partyTypeForm.displayNameField) continue;

    switch (field.type) {
      case "email":
        data[id] = "sample@example.com";
        break;
      case "phone":
        data[id] = "555-0100";
        break;
      case "integer": {
        const constraints = (field.constraints ?? {}) as Record<string, unknown>;
        const min = typeof constraints.min === "number" ? constraints.min : 1;
        data[id] = min;
        break;
      }
      case "money": {
        const constraints = (field.constraints ?? {}) as Record<string, unknown>;
        const minCents =
          typeof constraints.minCents === "number"
            ? Math.max(constraints.minCents, 100000)
            : 100000;
        data[id] = minCents;
        break;
      }
      case "date":
        data[id] = "2026-12-31";
        break;
      case "boolean":
        data[id] = true;
        break;
      case "select": {
        const activeOpt = (field.options ?? []).find((o) => !o.archived && o.id);
        if (activeOpt?.id) data[id] = activeOpt.id;
        break;
      }
      default:
        data[id] =
          id === partyTypeForm.displayNameField ? "Sample Person" : "Sample";
        break;
    }
  }
  return data;
}

export function AppOnboardingCard({
  workspaceId,
  appId,
  onSeeded,
}: AppOnboardingCardProps) {
  const [visible, setVisible] = useState(false);
  const [forms, setForms] = useState<FormsResponse | null>(null);
  const [isOwner, setIsOwner] = useState(false);
  const [seeding, setSeeding] = useState(false);
  const [seedError, setSeedError] = useState<string | null>(null);

  const dismissKey = `fw_onboarding_dismissed_${appId}`;

  useEffect(() => {
    let active = true;
    async function check() {
      try {
        if (
          typeof window !== "undefined" &&
          window.sessionStorage?.getItem(dismissKey) === "1"
        ) {
          return;
        }
      } catch {
        // ignore storage access issues
      }

      try {
        const [partiesRes, formsRes, meRes] = await Promise.all([
          listParties(workspaceId, appId, { size: 1 }),
          getForms(workspaceId, appId),
          getMe().catch(() => null),
        ]);
        if (!active) return;
        if (!partiesRes || !formsRes || partiesRes.total > 0) {
          return;
        }
        const ws = meRes?.workspaces?.find((w) => w.workspaceId === workspaceId);
        setIsOwner(ws?.role === "OWNER");
        setForms(formsRes);
        setVisible(true);
      } catch {
        // Fail silently to hidden so dashboard tests/resilience are unaffected
      }
    }
    void check();
    return () => {
      active = false;
    };
  }, [workspaceId, appId, dismissKey]);

  if (!visible || !forms) {
    return null;
  }

  const firstPartyType = forms.partyTypes[0];
  const hasCharges = (forms.chargeSchedules ?? []).length > 0;
  const firstChecklist = (forms.checklists ?? [])[0];

  const handleDismiss = () => {
    try {
      window.sessionStorage?.setItem(dismissKey, "1");
    } catch {
      // ignore
    }
    setVisible(false);
  };

  const handleLoadSampleData = async () => {
    if (!firstPartyType?.id) return;
    setSeeding(true);
    setSeedError(null);
    try {
      const party = await createParty(workspaceId, appId, {
        type: firstPartyType.id,
        data: buildSamplePartyData(firstPartyType),
      });

      if (hasCharges) {
        await createCharge(
          workspaceId,
          appId,
          party.id,
          {
            label: "Sample Charge",
            amountCents: 100000,
            dueDate: "2026-12-01",
          },
          crypto.randomUUID()
        );
      } else if (firstChecklist?.id) {
        await assignChecklist(workspaceId, appId, party.id, firstChecklist.id);
      }

      setVisible(false);
      await onSeeded?.();
    } catch (err) {
      setSeedError(toAppError(err).message);
    } finally {
      setSeeding(false);
    }
  };

  return (
    <section
      aria-label="Getting started"
      className="bg-white rounded-lg border border-[#E2E5EA] p-6 space-y-4"
    >
      <div className="flex items-start justify-between gap-4">
        <div className="space-y-1">
          <h2 className="text-lg font-semibold text-[#1B1F27]">
            Get started with {forms.appName}
          </h2>
          <p className="text-sm text-[#5B6472]">
            Follow these three quick steps to set up your workspace.
          </p>
        </div>
        <Button
          type="button"
          variant="ghost"
          size="sm"
          onClick={handleDismiss}
          aria-label="Dismiss"
          className="min-h-[44px] h-11 text-[#5B6472]"
        >
          <X className="h-4 w-4 mr-1" />
          Dismiss
        </Button>
      </div>

      {seedError && (
        <Alert variant="destructive" role="alert">
          <AlertDescription>{seedError}</AlertDescription>
        </Alert>
      )}

      <ol className="grid grid-cols-1 md:grid-cols-3 gap-4 text-sm">
        <li className="rounded-md border border-[#E2E5EA] bg-[#F6F7F9] p-4 space-y-1">
          <span className="font-medium text-[#1B1F27]">
            1. Add a {firstPartyType?.label ?? "person"}
          </span>
          <p className="text-xs text-[#5B6472]">
            Create your first entry to track balances or documents.
          </p>
          {firstPartyType?.id && (
            <Link
              href={`/app/w/${workspaceId}/apps/${appId}/parties/${firstPartyType.id}/new`}
              className="inline-block text-xs font-medium text-[#2F4BC0] hover:underline pt-1"
            >
              Add {firstPartyType.label}
            </Link>
          )}
        </li>

        <li className="rounded-md border border-[#E2E5EA] bg-[#F6F7F9] p-4 space-y-1">
          <span className="font-medium text-[#1B1F27]">
            2. Track {hasCharges ? "charges" : "documents"}
          </span>
          <p className="text-xs text-[#5B6472]">
            {hasCharges
              ? "Generate scheduled charges or record payments."
              : "Assign a checklist and review uploaded files."}
          </p>
          <Link
            href={`/app/w/${workspaceId}/apps/${appId}/${hasCharges ? "charges" : "documents"}`}
            className="inline-block text-xs font-medium text-[#2F4BC0] hover:underline pt-1"
          >
            Open {hasCharges ? "Charges" : "Documents"}
          </Link>
        </li>

        <li className="rounded-md border border-[#E2E5EA] bg-[#F6F7F9] p-4 space-y-1">
          <span className="font-medium text-[#1B1F27]">
            3. Review reminders
          </span>
          <p className="text-xs text-[#5B6472]">
            Preview due reminders and opt in when you are ready.
          </p>
          <Link
            href={`/app/w/${workspaceId}/apps/${appId}/reminders`}
            className="inline-block text-xs font-medium text-[#2F4BC0] hover:underline pt-1"
          >
            Open Reminders
          </Link>
        </li>
      </ol>

      {isOwner && firstPartyType?.id && (
        <div>
          <Button
            type="button"
            disabled={seeding}
            onClick={() => void handleLoadSampleData()}
            className="min-h-[44px] h-11 bg-[#2F4BC0] hover:bg-[#253ca0] text-white"
          >
            <Sparkles className="h-4 w-4 mr-1.5" />
            {seeding ? "Loading sample data..." : "Load sample data"}
          </Button>
        </div>
      )}
    </section>
  );
}
