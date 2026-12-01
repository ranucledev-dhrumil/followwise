"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { ArrowLeft, Download, RefreshCw, Trash2, Upload } from "lucide-react";
import {
  approveDocumentRequest,
  cancelDocumentRequest,
  downloadDocument,
  getDocumentRequest,
  getMe,
  purgeDocumentVersion,
  rejectDocumentRequest,
  toAppError,
  updateDocumentDueDate,
  uploadDocument,
  type DocumentRequestItem,
} from "@/lib/api";
import { formatDate } from "@/lib/format";
import { DocumentStatusBadge } from "@/components/shared/DocumentStatusBadge";
import { ErrorState } from "@/components/shared/ErrorState";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";

const MAX_UPLOAD_BYTES = 4 * 1024 * 1024;

export default function DocumentDetailPage() {
  const params = useParams<{
    workspaceId: string;
    appId: string;
    requestId: string;
  }>();
  const workspaceId = params?.workspaceId ?? "";
  const appId = params?.appId ?? "";
  const requestId = params?.requestId ?? "";

  const [request, setRequest] = useState<DocumentRequestItem | null>(null);
  const [isOwner, setIsOwner] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notFound, setNotFound] = useState(false);

  // Upload state
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);

  // Workflow state
  const [expiresOn, setExpiresOn] = useState("");
  const [rejectReason, setRejectReason] = useState("");
  const [dueDateInput, setDueDateInput] = useState("");
  const [actionPending, setActionPending] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);
  const [staleConflict, setStaleConflict] = useState(false);
  const [downloadingId, setDownloadingId] = useState<string | null>(null);

  const loadDetail = useCallback(async () => {
    if (!workspaceId || !appId || !requestId) return;
    try {
      const [reqRes, meRes] = await Promise.all([
        getDocumentRequest(workspaceId, appId, requestId),
        getMe().catch(() => null),
      ]);
      const ws = meRes?.workspaces?.find((w) => w.workspaceId === workspaceId);
      setIsOwner(ws?.role === "OWNER");
      setRequest(reqRes);
      setDueDateInput(reqRes.dueDate ?? "");
      setError(null);
      setNotFound(false);
      setStaleConflict(false);
      setActionError(null);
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
  }, [workspaceId, appId, requestId]);

  const handleRetry = () => {
    setLoading(true);
    setError(null);
    setNotFound(false);
    void loadDetail();
  };

  useEffect(() => {
    let active = true;
    async function run() {
      if (active) {
        await loadDetail();
      }
    }
    void run();
    return () => {
      active = false;
    };
  }, [loadDetail]);

  const handleWorkflowError = (err: unknown) => {
    const appErr = toAppError(err);
    setActionError(appErr.message);
    if (appErr.status === 409 && appErr.type === "stale_version") {
      setStaleConflict(true);
    }
  };

  const handleUpload = async (e: React.FormEvent) => {
    e.preventDefault();
    setUploadError(null);
    if (!selectedFile) {
      setUploadError("Select a file to upload.");
      return;
    }
    if (selectedFile.size > MAX_UPLOAD_BYTES) {
      setUploadError("File exceeds the 4 MiB maximum size.");
      return;
    }
    setUploading(true);
    try {
      await uploadDocument(
        workspaceId,
        appId,
        requestId,
        selectedFile,
        selectedFile.name
      );
      setSelectedFile(null);
      await loadDetail();
    } catch (err) {
      setUploadError(toAppError(err).message);
    } finally {
      setUploading(false);
    }
  };

  const handleApprove = async () => {
    if (!request) return;
    setActionError(null);
    setStaleConflict(false);
    const trimmedExpiry = expiresOn.trim();
    if (trimmedExpiry && !/^\d{4}-\d{2}-\d{2}$/.test(trimmedExpiry)) {
      setActionError("Expiry date must be YYYY-MM-DD.");
      return;
    }
    setActionPending(true);
    try {
      const updated = await approveDocumentRequest(
        workspaceId,
        appId,
        requestId,
        {
          expectedVersion: request.version,
          expiresOn: trimmedExpiry || undefined,
        }
      );
      setRequest(updated);
      setExpiresOn("");
    } catch (err) {
      handleWorkflowError(err);
    } finally {
      setActionPending(false);
    }
  };

  const handleReject = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!request) return;
    setActionError(null);
    setStaleConflict(false);
    const trimmed = rejectReason.trim();
    if (trimmed.length < 1 || trimmed.length > 200) {
      setActionError("Rejection reason must be between 1 and 200 characters.");
      return;
    }
    setActionPending(true);
    try {
      const updated = await rejectDocumentRequest(
        workspaceId,
        appId,
        requestId,
        {
          expectedVersion: request.version,
          reason: trimmed,
        }
      );
      setRequest(updated);
      setRejectReason("");
    } catch (err) {
      handleWorkflowError(err);
    } finally {
      setActionPending(false);
    }
  };

  const handleUpdateDueDate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!request) return;
    setActionError(null);
    setStaleConflict(false);
    const trimmed = dueDateInput.trim();
    if (trimmed && !/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) {
      setActionError("Due date must be YYYY-MM-DD.");
      return;
    }
    setActionPending(true);
    try {
      const updated = await updateDocumentDueDate(
        workspaceId,
        appId,
        requestId,
        {
          expectedVersion: request.version,
          dueDate: trimmed || null,
        }
      );
      setRequest(updated);
    } catch (err) {
      handleWorkflowError(err);
    } finally {
      setActionPending(false);
    }
  };

  const handleCancel = async () => {
    if (!request) return;
    setActionError(null);
    setStaleConflict(false);
    setActionPending(true);
    try {
      const updated = await cancelDocumentRequest(
        workspaceId,
        appId,
        requestId,
        { expectedVersion: request.version }
      );
      setRequest(updated);
    } catch (err) {
      handleWorkflowError(err);
    } finally {
      setActionPending(false);
    }
  };

  const handleDownload = async (docId: string, filename: string) => {
    setActionError(null);
    setDownloadingId(docId);
    try {
      const blob = await downloadDocument(workspaceId, appId, docId);
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement("a");
      anchor.href = url;
      anchor.download = filename || "document";
      document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();
      URL.revokeObjectURL(url);
    } catch (err) {
      setActionError(toAppError(err).message);
    } finally {
      setDownloadingId(null);
    }
  };

  const handlePurge = async (docId: string) => {
    setActionError(null);
    setActionPending(true);
    try {
      await purgeDocumentVersion(workspaceId, appId, docId);
      await loadDetail();
    } catch (err) {
      setActionError(toAppError(err).message);
    } finally {
      setActionPending(false);
    }
  };

  if (loading) {
    return (
      <div className="space-y-4" aria-label="Loading document request">
        <Skeleton className="h-8 w-56" />
        <Skeleton className="h-48 w-full" />
      </div>
    );
  }

  if (notFound) {
    return <ErrorState title="Not found" message="Not found." />;
  }

  if (error || !request) {
    return (
      <ErrorState
        message={error || "Something went wrong. Please try again."}
        onRetry={handleRetry}
      />
    );
  }

  const normStatus = request.status.toUpperCase();
  const isCancelled = normStatus === "CANCELLED";
  const isReceived = normStatus === "RECEIVED";
  const versions = request.versions ?? [];

  return (
    <div className="max-w-3xl space-y-6">
      <div>
        <Link
          href={`/app/w/${workspaceId}/apps/${appId}/documents`}
          className="inline-flex items-center text-sm text-[#5B6472] hover:text-[#2F4BC0] mb-2"
        >
          <ArrowLeft className="h-4 w-4 mr-1" />
          Back to Documents
        </Link>
        <div className="flex items-center gap-3 flex-wrap">
          <h1 className="text-2xl font-semibold text-[#1B1F27] tracking-tight">
            {request.label}
          </h1>
          <DocumentStatusBadge
            status={request.status}
            overdue={request.overdue}
            expired={request.expired}
          />
        </div>
        {request.statusReason && (
          <p className="text-sm text-[#B42318] mt-1">
            Reason: {request.statusReason}
          </p>
        )}
      </div>

      {actionError && (
        <Alert variant="destructive" role="alert">
          <AlertDescription className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
            <span>{actionError}</span>
            {staleConflict && (
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => void loadDetail()}
                className="min-h-[44px] h-11 shrink-0 bg-white text-[#1B1F27]"
              >
                <RefreshCw className="h-4 w-4 mr-1.5" />
                Refresh
              </Button>
            )}
          </AlertDescription>
        </Alert>
      )}

      {!isCancelled && (
        <div className="bg-white rounded-lg border border-[#E2E5EA] p-6 space-y-4">
          <h2 className="text-lg font-semibold text-[#1B1F27]">
            Upload document
          </h2>
          {uploadError && (
            <Alert variant="destructive" role="alert">
              <AlertDescription>{uploadError}</AlertDescription>
            </Alert>
          )}
          <form onSubmit={handleUpload} noValidate className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="doc-upload-file">
                File (PDF, PNG, or JPEG, max 4 MiB)
              </Label>
              <Input
                id="doc-upload-file"
                type="file"
                accept="application/pdf,image/png,image/jpeg"
                disabled={uploading}
                onChange={(e) => {
                  setUploadError(null);
                  setSelectedFile(e.target.files?.[0] ?? null);
                }}
                className="min-h-[44px] h-11"
              />
            </div>
            <Button
              type="submit"
              disabled={uploading}
              className="min-h-[44px] h-11 bg-[#2F4BC0] hover:bg-[#253ca0] text-white"
            >
              <Upload className="h-4 w-4 mr-1.5" />
              {uploading ? "Uploading..." : "Upload file"}
            </Button>
          </form>
        </div>
      )}

      {isReceived && (
        <div className="bg-white rounded-lg border border-[#E2E5EA] p-6 space-y-6">
          <h2 className="text-lg font-semibold text-[#1B1F27]">
            Review submission
          </h2>

          <div className="space-y-3 border-b border-[#E2E5EA] pb-5">
            <div className="space-y-1.5 max-w-xs">
              <Label htmlFor="approve-expires-on">
                Expires on (optional)
              </Label>
              <Input
                id="approve-expires-on"
                type="date"
                value={expiresOn}
                disabled={actionPending}
                onChange={(e) => setExpiresOn(e.target.value)}
                className="min-h-[44px] h-11"
              />
            </div>
            <Button
              type="button"
              disabled={actionPending}
              onClick={() => void handleApprove()}
              className="min-h-[44px] h-11 bg-[#1E7A46] hover:bg-[#176137] text-white"
            >
              {actionPending ? "Saving..." : "Approve"}
            </Button>
          </div>

          <form onSubmit={handleReject} noValidate className="space-y-3">
            <div className="space-y-1.5">
              <Label htmlFor="reject-reason">
                Rejection reason <span className="text-[#B42318]">*</span>
              </Label>
              <Input
                id="reject-reason"
                type="text"
                value={rejectReason}
                disabled={actionPending}
                onChange={(e) => setRejectReason(e.target.value)}
                placeholder="Explain what needs to be fixed"
                className="min-h-[44px] h-11"
              />
            </div>
            <Button
              type="submit"
              disabled={actionPending}
              className="min-h-[44px] h-11 bg-[#B42318] hover:bg-[#911c13] text-white"
            >
              {actionPending ? "Saving..." : "Reject"}
            </Button>
          </form>
        </div>
      )}

      {!isCancelled && (
        <div className="bg-white rounded-lg border border-[#E2E5EA] p-6 space-y-4">
          <h2 className="text-lg font-semibold text-[#1B1F27]">Settings</h2>
          <form
            onSubmit={handleUpdateDueDate}
            noValidate
            className="flex flex-col sm:flex-row sm:items-end gap-3"
          >
            <div className="space-y-1.5">
              <Label htmlFor="request-due-date">Due date</Label>
              <Input
                id="request-due-date"
                type="date"
                value={dueDateInput}
                disabled={actionPending}
                onChange={(e) => setDueDateInput(e.target.value)}
                className="min-h-[44px] h-11"
              />
            </div>
            <Button
              type="submit"
              variant="outline"
              disabled={actionPending}
              className="min-h-[44px] h-11"
            >
              Update due date
            </Button>
          </form>

          {isOwner && (
            <div className="pt-2 border-t border-[#E2E5EA]">
              <Button
                type="button"
                variant="outline"
                disabled={actionPending}
                onClick={() => void handleCancel()}
                className="min-h-[44px] h-11 text-[#B42318] border-[#B42318]/40 hover:bg-rose-50"
              >
                Cancel request
              </Button>
            </div>
          )}
        </div>
      )}

      <div className="bg-white rounded-lg border border-[#E2E5EA] overflow-hidden">
        <div className="px-6 py-4 border-b border-[#E2E5EA]">
          <h2 className="text-lg font-semibold text-[#1B1F27]">Versions</h2>
        </div>
        {versions.length === 0 ? (
          <p className="px-6 py-4 text-sm text-[#5B6472]">
            No files uploaded yet.
          </p>
        ) : (
          <div className="divide-y divide-[#E2E5EA]">
            {versions.map((v) => {
              const isCurrent = v.id === request.currentDocumentId;
              const isPurged = Boolean(v.purgedAt);
              const uploadedDate = v.uploadedAt
                ? v.uploadedAt.slice(0, 10)
                : "";
              return (
                <div
                  key={v.id}
                  className="px-6 py-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3"
                >
                  <div className="space-y-0.5">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="text-sm font-medium text-[#1B1F27]">
                        v{v.versionNo} · {v.originalFilename}
                      </span>
                      {isCurrent && (
                        <span className="text-xs font-medium text-[#1E7A46]">
                          (Current)
                        </span>
                      )}
                      {isPurged && (
                        <span className="text-xs font-medium text-[#5B6472]">
                          (Purged)
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-[#5B6472]">
                      {v.contentType} · {v.sizeBytes} bytes
                      {uploadedDate && /^\d{4}-\d{2}-\d{2}$/.test(uploadedDate)
                        ? ` · Uploaded ${formatDate(uploadedDate)}`
                        : ""}
                    </p>
                  </div>

                  <div className="flex items-center gap-2">
                    {!isPurged && (
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        disabled={downloadingId === v.id}
                        onClick={() =>
                          void handleDownload(v.id, v.originalFilename)
                        }
                        className="min-h-[44px] h-11"
                      >
                        <Download className="h-4 w-4 mr-1.5" />
                        {downloadingId === v.id ? "Downloading..." : "Download"}
                      </Button>
                    )}
                    {isOwner && !isCurrent && !isPurged && (
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        disabled={actionPending}
                        onClick={() => void handlePurge(v.id)}
                        className="min-h-[44px] h-11 text-[#B42318]"
                      >
                        <Trash2 className="h-4 w-4 mr-1.5" />
                        Purge
                      </Button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
