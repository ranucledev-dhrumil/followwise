"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { Archive, Plus, Search, Users } from "lucide-react";
import {
  getForms,
  listParties,
  toAppError,
  type FormsResponse,
  type PageResponseParty,
} from "@/lib/api";
import { formatPartyFieldValue } from "@/components/shared/party-field-format";
import { EmptyState } from "@/components/shared/EmptyState";
import { ErrorState } from "@/components/shared/ErrorState";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";

const PAGE_SIZE = 20;

export default function PeopleListPage() {
  const params = useParams<{
    workspaceId: string;
    appId: string;
    partyType: string;
  }>();
  const workspaceId = params?.workspaceId ?? "";
  const appId = params?.appId ?? "";
  const partyType = params?.partyType ?? "";

  const [forms, setForms] = useState<FormsResponse | null>(null);
  const [data, setData] = useState<PageResponseParty | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notFound, setNotFound] = useState(false);

  const [searchInput, setSearchInput] = useState("");
  const [q, setQ] = useState("");
  const [archived, setArchived] = useState(false);
  const [page, setPage] = useState(0);

  const loadData = useCallback(async () => {
    if (!workspaceId || !appId || !partyType) return;
    try {
      const [formsRes, partiesRes] = await Promise.all([
        getForms(workspaceId, appId),
        listParties(workspaceId, appId, {
          type: partyType,
          q: q || undefined,
          archived,
          page,
          size: PAGE_SIZE,
        }),
      ]);
      const matched = formsRes.partyTypes.find((pt) => pt.id === partyType);
      if (!matched) {
        setForms(formsRes);
        setNotFound(true);
        return;
      }
      setForms(formsRes);
      setData(partiesRes);
      setError(null);
      setNotFound(false);
    } catch (err) {
      const appErr = toAppError(err);
      if (appErr.status === 404) {
        setNotFound(true);
      } else {
        setError(appErr.message);
      }
    } finally {
      setLoading(false);
    }
  }, [workspaceId, appId, partyType, q, archived, page]);

  const handleRetry = () => {
    setLoading(true);
    setError(null);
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

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setPage(0);
    setQ(searchInput.trim());
  };

  if (loading) {
    return (
      <div className="space-y-4" aria-label="Loading people">
        <div className="flex items-center justify-between">
          <Skeleton className="h-8 w-40" />
          <Skeleton className="h-11 w-32" />
        </div>
        <Skeleton className="h-11 w-full" />
        <Skeleton className="h-48 w-full" />
      </div>
    );
  }

  if (notFound) {
    return <ErrorState title="Not found" message="Not found." />;
  }

  if (error || !forms || !data) {
    return (
      <ErrorState
        message={error || "Something went wrong. Please try again."}
        onRetry={handleRetry}
      />
    );
  }

  const partyTypeForm = forms.partyTypes.find((pt) => pt.id === partyType);
  if (!partyTypeForm) {
    return <ErrorState title="Not found" message="Not found." />;
  }

  const label = partyTypeForm.label || partyType;
  const fieldsById = new Map(
    (partyTypeForm.fields ?? []).map((f) => [f.id ?? "", f])
  );
  const columns =
    partyTypeForm.listColumns && partyTypeForm.listColumns.length > 0
      ? partyTypeForm.listColumns
      : partyTypeForm.displayNameField
        ? [partyTypeForm.displayNameField]
        : [];

  const newHref = `/app/w/${workspaceId}/apps/${appId}/parties/${partyType}/new`;
  const totalPages = Math.max(1, Math.ceil(data.total / PAGE_SIZE));

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold text-[#1B1F27] tracking-tight">
            {label}
          </h1>
          <p className="text-sm text-[#5B6472]">
            {data.total} {data.total === 1 ? "entry" : "entries"}
          </p>
        </div>
        <Link
          href={newHref}
          className="inline-flex items-center justify-center rounded-md bg-[#2F4BC0] hover:bg-[#253ca0] text-white text-sm font-medium px-4 min-h-[44px] h-11"
        >
          <Plus className="h-4 w-4 mr-1.5" />
          Add {label}
        </Link>
      </div>

      <form
        onSubmit={handleSearchSubmit}
        className="flex flex-col sm:flex-row sm:items-center gap-3 bg-white p-4 rounded-lg border border-[#E2E5EA]"
      >
        <div className="relative flex-1">
          <Search className="h-4 w-4 text-[#5B6472] absolute left-3 top-1/2 -translate-y-1/2" />
          <Input
            type="search"
            aria-label={`Search ${label}`}
            placeholder={`Search ${label.toLowerCase()}...`}
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
            className="pl-9 min-h-[44px] h-11"
          />
        </div>
        <Button
          type="submit"
          variant="outline"
          className="min-h-[44px] h-11"
        >
          Search
        </Button>
        <label className="inline-flex items-center gap-2 text-sm text-[#1B1F27] min-h-[44px] px-2 cursor-pointer">
          <input
            type="checkbox"
            checked={archived}
            onChange={(e) => {
              setPage(0);
              setArchived(e.target.checked);
            }}
            className="h-4 w-4 rounded border-[#E2E5EA] text-[#2F4BC0]"
          />
          Include archived
        </label>
      </form>

      {data.items.length === 0 ? (
        <EmptyState
          icon={<Users className="h-6 w-6" />}
          message={`No ${label.toLowerCase()} found yet.`}
          action={{ label: `Add ${label}`, href: newHref }}
        />
      ) : (
        <>
          {/* Desktop table */}
          <div className="hidden md:block bg-white rounded-lg border border-[#E2E5EA] overflow-hidden">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-[#F6F7F9] border-b border-[#E2E5EA]">
                  {columns.map((colId) => (
                    <th
                      key={colId}
                      className="px-4 py-3 text-xs font-semibold text-[#5B6472] uppercase tracking-wider"
                    >
                      {fieldsById.get(colId)?.label ?? colId}
                    </th>
                  ))}
                  <th className="px-4 py-3 text-xs font-semibold text-[#5B6472] uppercase tracking-wider">
                    Status
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E2E5EA]">
                {data.items.map((party) => {
                  const detailHref = `/app/w/${workspaceId}/apps/${appId}/parties/${partyType}/${party.id}`;
                  return (
                    <tr key={party.id} className="hover:bg-[#F6F7F9]/60">
                      {columns.map((colId, idx) => {
                        const field = fieldsById.get(colId);
                        const formatted = formatPartyFieldValue(
                          party.data?.[colId],
                          field,
                          forms.currency
                        );
                        return (
                          <td
                            key={colId}
                            className="px-4 py-3 text-sm text-[#1B1F27] tabular-nums"
                          >
                            {idx === 0 ? (
                              <Link
                                href={detailHref}
                                className="font-medium text-[#2F4BC0] hover:underline"
                              >
                                {formatted === "—" ? party.displayName : formatted}
                              </Link>
                            ) : (
                              formatted
                            )}
                          </td>
                        );
                      })}
                      <td className="px-4 py-3 text-sm">
                        {party.archived ? (
                          <span className="inline-flex items-center gap-1 rounded-full bg-[#F6F7F9] border border-[#E2E5EA] px-2.5 py-0.5 text-xs font-medium text-[#5B6472]">
                            <Archive className="h-3.5 w-3.5" />
                            Archived
                          </span>
                        ) : (
                          <span className="text-xs font-medium text-[#1E7A46]">
                            Active
                          </span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {/* Mobile cards */}
          <div className="md:hidden space-y-3">
            {data.items.map((party) => {
              const detailHref = `/app/w/${workspaceId}/apps/${appId}/parties/${partyType}/${party.id}`;
              return (
                <Link
                  key={party.id}
                  href={detailHref}
                  className="block bg-white rounded-lg border border-[#E2E5EA] p-4 space-y-2"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-medium text-[#2F4BC0]">
                      {party.displayName}
                    </span>
                    {party.archived && (
                      <span className="inline-flex items-center gap-1 rounded-full bg-[#F6F7F9] border border-[#E2E5EA] px-2 py-0.5 text-xs text-[#5B6472]">
                        <Archive className="h-3 w-3" />
                        Archived
                      </span>
                    )}
                  </div>
                  <div className="space-y-1 text-sm text-[#5B6472]">
                    {columns.slice(1).map((colId) => {
                      const field = fieldsById.get(colId);
                      return (
                        <div key={colId} className="flex justify-between gap-2">
                          <span>{field?.label ?? colId}</span>
                          <span className="text-[#1B1F27] tabular-nums">
                            {formatPartyFieldValue(
                              party.data?.[colId],
                              field,
                              forms.currency
                            )}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                </Link>
              );
            })}
          </div>

          {totalPages > 1 && (
            <div className="flex items-center justify-between pt-2">
              <Button
                type="button"
                variant="outline"
                disabled={page === 0}
                onClick={() => setPage((p) => Math.max(0, p - 1))}
                className="min-h-[44px] h-11"
              >
                Previous
              </Button>
              <span className="text-sm text-[#5B6472]">
                Page {page + 1} of {totalPages}
              </span>
              <Button
                type="button"
                variant="outline"
                disabled={page + 1 >= totalPages}
                onClick={() => setPage((p) => p + 1)}
                className="min-h-[44px] h-11"
              >
                Next
              </Button>
            </div>
          )}
        </>
      )}
    </div>
  );
}
