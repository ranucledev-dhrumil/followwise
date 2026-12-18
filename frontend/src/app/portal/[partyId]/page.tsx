"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import {
  AlertCircle,
  ArrowLeft,
  CheckCircle2,
  Clock,
  Download,
  LogOut,
  Upload,
} from "lucide-react";
import {
  downloadPortalDocument,
  getPortalPartySummary,
  logout,
  toAppError,
  uploadPortalDocument,
  type PortalSummaryResponse,
} from "@/lib/api";
import { formatDate, formatMoney } from "@/lib/format";
import { DocumentStatusBadge } from "@/components/shared/DocumentStatusBadge";
import { ErrorState } from "@/components/shared/ErrorState";
import { AppIcon } from "@/components/shared/AppIcon";
import { ThemeToggle } from "@/components/shared/ThemeToggle";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";

const MAX_UPLOAD_BYTES = 4 * 1024 * 1024;

function ChargeBadge({ status }: { status?: string }) {
  const norm = (status ?? "PENDING").toUpperCase();
  if (norm === "PAID") {
    return (
      <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 border border-emerald-200 px-2.5 py-0.5 text-xs font-medium text-[#1E7A46] dark:text-emerald-400 dark:bg-emerald-500/15 dark:border-emerald-500/30 dark:text-emerald-300">
        <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
        Paid
      </span>
    );
  }
  if (norm === "OVERDUE") {
    return (
      <span className="inline-flex items-center gap-1 rounded-full bg-rose-50 border border-rose-200 px-2.5 py-0.5 text-xs font-medium text-destructive dark:bg-rose-500/15 dark:border-rose-500/30 dark:text-rose-300">
        <AlertCircle className="h-3.5 w-3.5" aria-hidden="true" />
        Overdue
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1 rounded-full bg-indigo-50 border border-indigo-200 px-2.5 py-0.5 text-xs font-medium text-primary dark:bg-indigo-500/15 dark:border-indigo-500/30 dark:text-indigo-300">
      <Clock className="h-3.5 w-3.5" aria-hidden="true" />
      Pending
    </span>
  );
}

export default function PortalPartyDetailPage() {
  const params = useParams<{ partyId: string }>();
  const partyId = params?.partyId ?? "";
  const router = useRouter();

  const [summary, setSummary] = useState<PortalSummaryResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notFound, setNotFound] = useState(false);

  const [uploadingReqId, setUploadingReqId] = useState<string | null>(null);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [downloadingId, setDownloadingId] = useState<string | null>(null);

  const loadSummary = useCallback(async () => {
    if (!partyId) return;
    try {
      const res = await getPortalPartySummary(partyId);
      setSummary(res);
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
  }, [partyId]);

  const handleRetry = () => {
    setLoading(true);
    setError(null);
    setNotFound(false);
    void loadSummary();
  };

  useEffect(() => {
    let active = true;
    async function run() {
      if (active) {
        await loadSummary();
      }
    }
    void run();
    return () => {
      active = false;
    };
  }, [loadSummary]);

  const handleUpload = async (requestId: string, file: File | null) => {
    if (!file) return;
    setUploadError(null);
    if (file.size > MAX_UPLOAD_BYTES) {
      setUploadError("File exceeds the 4 MiB upload limit.");
      return;
    }
    setUploadingReqId(requestId);
    try {
      await uploadPortalDocument(partyId, requestId, file, file.name);
      await loadSummary();
    } catch (err) {
      setUploadError(toAppError(err).message);
    } finally {
      setUploadingReqId(null);
    }
  };

  const handleDownload = async (requestId: string, versionId: string, fallbackName: string) => {
    setDownloadingId(versionId);
    setUploadError(null);
    try {
      const { blob, filename } = await downloadPortalDocument(partyId, requestId, versionId);
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = filename || fallbackName || "document";
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
    } catch (err) {
      setUploadError(toAppError(err).message);
    } finally {
      setDownloadingId(null);
    }
  };

  const handleSignOut = async () => {
    try {
      await logout();
    } finally {
      router.push("/login");
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-surface">
        <div className="max-w-[760px] mx-auto p-6 space-y-4">
          <Skeleton className="h-10 w-48" />
          <Skeleton className="h-32 w-full" />
          <Skeleton className="h-48 w-full" />
        </div>
      </div>
    );
  }

  if (notFound) {
    return (
      <div className="min-h-screen bg-surface">
        <div className="max-w-[760px] mx-auto p-6 space-y-4">
          <ErrorState title="Not found" message="Not found." />
          <Link
            href="/portal"
            className="inline-flex items-center text-sm font-medium text-primary hover:underline"
          >
            Back to portal
          </Link>
        </div>
      </div>
    );
  }

  if (error || !summary) {
    return (
      <div className="min-h-screen bg-surface">
        <div className="max-w-[760px] mx-auto p-6">
          <ErrorState message={error || "Unable to load portal."} onRetry={handleRetry} />
        </div>
      </div>
    );
  }

  const currency = summary.party.currency || "USD";
  const ledgerMode = summary.ledgerMode ?? "charges";
  const showLedger = ledgerMode !== "hidden";
  const isPayroll = ledgerMode === "payroll";
  const profileFields = summary.profileFields ?? [];
  const showDocuments =
    summary.hasChecklists !== false || summary.documentRequests.length > 0;

  return (
    <div className="min-h-screen bg-surface">
      <div className="max-w-[760px] mx-auto p-6 space-y-6">
        <header className="flex items-center justify-between gap-4 border-b border-subtle pb-4">
          <Link
            href="/portal"
            className="inline-flex items-center text-sm font-medium text-primary hover:underline min-h-[44px]"
          >
            <ArrowLeft className="h-4 w-4 mr-1.5" />
            All portals
          </Link>
          <div className="flex items-center gap-2">
            <ThemeToggle />
            <Button
              type="button"
              variant="ghost"
              onClick={() => void handleSignOut()}
              className="text-ink-muted hover:text-destructive min-h-[44px] h-11"
            >
              <LogOut className="h-4 w-4 mr-1.5" />
              Sign out
            </Button>
          </div>
        </header>

        <div className="flex items-center gap-3.5">
          <div className="h-11 w-11 rounded-xl bg-indigo-soft text-primary flex items-center justify-center shrink-0">
            <AppIcon icon={summary.party.appIcon} className="h-5 w-5" />
          </div>
          <div className="min-w-0">
            <p className="text-xs font-medium text-ink-muted truncate">
              {summary.party.appName}
            </p>
            <h1 className="text-2xl font-bold text-ink tracking-tight truncate">
              {summary.party.displayName}
            </h1>
          </div>
        </div>

        {uploadError && (
          <Alert variant="destructive" role="alert">
            <AlertDescription>{uploadError}</AlertDescription>
          </Alert>
        )}

        {profileFields.length > 0 && (
          <section
            aria-label="Your details"
            className="bg-card rounded-lg border border-subtle p-6 space-y-4"
          >
            <h2 className="text-lg font-semibold text-ink">
              Your Details
            </h2>
            <dl className="divide-y divide-subtle">
              {profileFields.map((field) => (
                <div
                  key={field.id}
                  className="py-2.5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-1"
                >
                  <dt className="text-sm font-medium text-ink-muted">
                    {field.label}
                  </dt>
                  <dd className="text-sm text-ink tabular-nums">
                    {field.value}
                  </dd>
                </div>
              ))}
            </dl>
          </section>
        )}

        {showLedger && (
          <section
            aria-label="Balance and charges"
            className="bg-card rounded-lg border border-subtle p-6 space-y-4"
          >
            <h2 className="text-lg font-semibold text-ink">
              {isPayroll ? "Payroll & Reimbursements" : "Balance & Charges"}
            </h2>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div className="rounded-md bg-surface border border-subtle p-3">
                <p className="text-xs text-ink-muted">
                  {isPayroll ? "Balance" : "Balance due"}
                </p>
                <p className="text-xl font-semibold text-ink tabular-nums mt-0.5">
                  {formatMoney(summary.ledgerSummary.balanceCents ?? 0, currency)}
                </p>
              </div>
              <div className="rounded-md bg-surface border border-subtle p-3">
                <p className="text-xs text-ink-muted">
                  {isPayroll ? "Total accrued" : "Total charged"}
                </p>
                <p className="text-base font-medium text-ink tabular-nums mt-0.5">
                  {formatMoney(summary.ledgerSummary.totalChargedCents ?? 0, currency)}
                </p>
              </div>
              <div className="rounded-md bg-surface border border-subtle p-3">
                <p className="text-xs text-ink-muted">Total paid</p>
                <p className="text-base font-medium text-[#1E7A46] dark:text-emerald-400 tabular-nums mt-0.5">
                  {formatMoney(summary.ledgerSummary.totalPaidCents ?? 0, currency)}
                </p>
              </div>
            </div>

            {summary.charges.length === 0 ? (
              <p className="text-sm text-ink-muted">
                {isPayroll ? "No payroll entries yet." : "No charges yet."}
              </p>
            ) : (
              <ul className="divide-y divide-subtle">
                {summary.charges.map((ch) => (
                  <li
                    key={ch.id}
                    className="py-3 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2"
                  >
                    <div>
                      <p className="text-sm font-medium text-ink">
                        {ch.label}
                      </p>
                      <p className="text-xs text-ink-muted">
                        Due {ch.dueDate ? formatDate(ch.dueDate) : "—"}
                      </p>
                    </div>
                    <div className="flex items-center gap-3">
                      <span className="text-sm font-medium text-ink tabular-nums">
                        {formatMoney(ch.outstandingCents ?? ch.amountCents ?? 0, currency)}
                      </span>
                      <ChargeBadge status={ch.status} />
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </section>
        )}

        {showDocuments && (
          <section
            aria-label="Document requests"
            className="bg-card rounded-lg border border-subtle p-6 space-y-4"
          >
          <h2 className="text-lg font-semibold text-ink">
            Document Requests
          </h2>

          {summary.documentRequests.length === 0 ? (
            <p className="text-sm text-ink-muted">No documents requested.</p>
          ) : (
            <ul className="divide-y divide-subtle">
              {summary.documentRequests.map((req) => {
                const canUpload =
                  req.status === "PENDING" || req.status === "REJECTED";
                const isUploading = uploadingReqId === req.requestId;
                return (
                  <li key={req.requestId} className="py-4 space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <p className="text-sm font-medium text-ink">
                          {req.label}
                          {req.required && (
                            <span className="ml-1 text-xs text-destructive">
                              *
                            </span>
                          )}
                        </p>
                        {req.dueDate && (
                          <p className="text-xs text-ink-muted">
                            Due {formatDate(req.dueDate)}
                          </p>
                        )}
                        {req.status === "REJECTED" && req.statusReason && (
                          <p className="text-xs text-destructive mt-1">
                            Reason: {req.statusReason}
                          </p>
                        )}
                      </div>
                      <DocumentStatusBadge status={req.status} />
                    </div>

                    {req.versions && req.versions.length > 0 && (
                      <div className="flex flex-wrap gap-2">
                        {req.versions.map((v) => (
                          <Button
                            key={v.id}
                            type="button"
                            variant="outline"
                            size="sm"
                            disabled={downloadingId === v.id}
                            onClick={() =>
                              void handleDownload(
                                req.requestId,
                                v.id,
                                v.originalFilename
                              )
                            }
                            className="min-h-[40px]"
                          >
                            <Download className="h-3.5 w-3.5 mr-1.5" />
                            {downloadingId === v.id
                              ? "Downloading..."
                              : `v${v.versionNo}: ${v.originalFilename}`}
                          </Button>
                        ))}
                      </div>
                    )}

                    {canUpload && (
                      <div>
                        <label className="inline-flex items-center gap-2 cursor-pointer rounded-md border border-subtle bg-surface hover:bg-card px-3 py-2 text-sm font-medium text-ink min-h-[44px]">
                          <Upload className="h-4 w-4 text-primary" />
                          <span>
                            {isUploading ? "Uploading..." : `Upload ${req.label}`}
                          </span>
                          <input
                            type="file"
                            aria-label={`Upload ${req.label}`}
                            disabled={isUploading}
                            accept=".pdf,.png,.jpg,.jpeg,application/pdf,image/png,image/jpeg"
                            className="sr-only"
                            onChange={(e) => {
                              const f = e.target.files?.[0] ?? null;
                              e.target.value = "";
                              void handleUpload(req.requestId, f);
                            }}
                          />
                        </label>
                      </div>
                    )}
                  </li>
                );
              })}
            </ul>
          )}
          </section>
        )}
      </div>
    </div>
  );
}
