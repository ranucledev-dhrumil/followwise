"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import {
  createParty,
  getForms,
  toAppError,
  type FormsResponse,
} from "@/lib/api";
import { DynamicPartyForm } from "@/components/shared/DynamicPartyForm";
import { ErrorState } from "@/components/shared/ErrorState";
import { Skeleton } from "@/components/ui/skeleton";

export default function NewPartyPage() {
  const params = useParams<{
    workspaceId: string;
    appId: string;
    partyType: string;
  }>();
  const router = useRouter();
  const workspaceId = params?.workspaceId ?? "";
  const appId = params?.appId ?? "";
  const partyType = params?.partyType ?? "";

  const [forms, setForms] = useState<FormsResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [notFound, setNotFound] = useState(false);

  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);

  const loadForms = useCallback(async () => {
    if (!workspaceId || !appId || !partyType) return;
    try {
      const formsRes = await getForms(workspaceId, appId);
      const matched = formsRes.partyTypes.find((pt) => pt.id === partyType);
      if (!matched) {
        setNotFound(true);
        return;
      }
      setForms(formsRes);
      setLoadError(null);
      setNotFound(false);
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
  }, [workspaceId, appId, partyType]);

  const handleRetry = () => {
    setLoading(true);
    setLoadError(null);
    setNotFound(false);
    void loadForms();
  };

  useEffect(() => {
    let active = true;
    async function run() {
      if (active) {
        await loadForms();
      }
    }
    void run();
    return () => {
      active = false;
    };
  }, [loadForms]);

  const handleSubmit = async (data: Record<string, unknown>) => {
    setSubmitting(true);
    setSubmitError(null);
    try {
      const created = await createParty(workspaceId, appId, {
        type: partyType,
        data,
      });
      router.push(
        `/app/w/${workspaceId}/apps/${appId}/parties/${partyType}/${created.id}`
      );
    } catch (err) {
      setSubmitError(toAppError(err).message);
      setSubmitting(false);
    }
  };

  if (loading) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-8 w-48" />
        <Skeleton className="h-64 w-full" />
      </div>
    );
  }

  if (notFound) {
    return <ErrorState title="Not found" message="Not found." />;
  }

  if (loadError || !forms) {
    return (
      <ErrorState
        message={loadError || "Something went wrong. Please try again."}
        onRetry={handleRetry}
      />
    );
  }

  const partyTypeForm = forms.partyTypes.find((pt) => pt.id === partyType);
  if (!partyTypeForm) {
    return <ErrorState title="Not found" message="Not found." />;
  }

  const listHref = `/app/w/${workspaceId}/apps/${appId}/parties/${partyType}`;

  return (
    <div className="max-w-2xl space-y-6">
      <div>
        <Link
          href={listHref}
          className="inline-flex items-center text-sm text-[#5B6472] hover:text-[#2F4BC0] mb-2"
        >
          <ArrowLeft className="h-4 w-4 mr-1" />
          Back to {partyTypeForm.label}
        </Link>
        <h1 className="text-2xl font-semibold text-[#1B1F27] tracking-tight">
          New {partyTypeForm.label}
        </h1>
      </div>

      <div className="bg-white rounded-lg border border-[#E2E5EA] p-6">
        <DynamicPartyForm
          partyTypeForm={partyTypeForm}
          mode="create"
          workspaceId={workspaceId}
          appId={appId}
          onSubmit={handleSubmit}
          submitting={submitting}
          error={submitError}
        />
      </div>
    </div>
  );
}
