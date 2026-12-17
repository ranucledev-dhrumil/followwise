"use client";

import React, { useEffect, useState, useCallback } from "react";
import { useRouter } from "next/navigation";
import { Building2 } from "lucide-react";
import { getMe, toAppError } from "@/lib/api";
import { Skeleton } from "@/components/ui/skeleton";
import { EmptyState } from "@/components/shared/EmptyState";
import { ErrorState } from "@/components/shared/ErrorState";

export default function AppRedirectPage() {
  const router = useRouter();
  const [loading, setLoading] = useState(true);
  const [empty, setEmpty] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadAndRedirect = useCallback(async () => {
    try {
      const me = await getMe();
      const workspaces = me.workspaces ?? [];
      const staffOrOwner = workspaces.find(
        (w) => w.role === "OWNER" || w.role === "STAFF"
      );
      if (staffOrOwner) {
        router.replace(`/app/w/${staffOrOwner.workspaceId}`);
      } else if (workspaces.some((w) => w.role === "PORTAL_USER")) {
        router.replace("/portal");
      } else if (workspaces.length > 0) {
        router.replace(`/app/w/${workspaces[0].workspaceId}`);
      } else {
        setEmpty(true);
        setLoading(false);
      }
    } catch (err) {
      setError(toAppError(err).message);
      setLoading(false);
    }
  }, [router]);

  const handleRetry = () => {
    setLoading(true);
    setError(null);
    setEmpty(false);
    void loadAndRedirect();
  };

  useEffect(() => {
    let active = true;
    async function run() {
      if (active) {
        await loadAndRedirect();
      }
    }
    void run();
    return () => {
      active = false;
    };
  }, [loadAndRedirect]);

  if (loading) {
    return (
      <div className="max-w-[960px] mx-auto p-6 space-y-4">
        <Skeleton className="h-8 w-48" />
        <Skeleton className="h-24 w-full" />
      </div>
    );
  }

  if (error) {
    return (
      <div className="max-w-[960px] mx-auto p-6">
        <ErrorState message={error} onRetry={handleRetry} />
      </div>
    );
  }

  if (empty) {
    return (
      <div className="max-w-[960px] mx-auto p-6">
        <EmptyState
          icon={<Building2 className="h-6 w-6" />}
          message="You do not belong to any workspace yet."
        />
      </div>
    );
  }

  return null;
}
