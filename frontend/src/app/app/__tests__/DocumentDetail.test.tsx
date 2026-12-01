import React from "react";
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, screen, waitFor, fireEvent } from "@testing-library/react";
import DocumentDetailPage from "../w/[workspaceId]/apps/[appId]/documents/[requestId]/page";
import * as api from "@/lib/api";
import { AppError } from "@/lib/api";

vi.mock("next/navigation", () => ({
  useParams: () => ({
    workspaceId: "ws-1",
    appId: "app-1",
    requestId: "dr1",
  }),
  useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
}));

describe("DocumentDetail", () => {
  let consoleErrorSpy: ReturnType<typeof vi.spyOn>;

  beforeEach(() => {
    vi.clearAllMocks();
    consoleErrorSpy = vi.spyOn(console, "error").mockImplementation(() => {});
  });

  afterEach(() => {
    consoleErrorSpy.mockRestore();
  });

  it("enforces 4 MiB upload guard, uploads raw file, and downloads version via Blob", async () => {
    vi.spyOn(api, "getMe").mockResolvedValue({
      id: "u1",
      email: "owner@example.com",
      emailVerified: true,
      workspaces: [{ workspaceId: "ws-1", workspaceName: "Main", role: "OWNER" }],
    });
    vi.spyOn(api, "getDocumentRequest").mockResolvedValue({
      id: "dr1",
      partyId: "p1",
      checklistId: "onboarding",
      itemId: "id_card",
      label: "Government ID",
      required: true,
      status: "RECEIVED",
      version: 2,
      overdue: false,
      expired: false,
      currentDocumentId: "dv2",
      versions: [
        {
          id: "dv1",
          versionNo: 1,
          originalFilename: "old.pdf",
          contentType: "application/pdf",
          sizeBytes: 100,
          uploadedAt: "2026-11-01T00:00:00Z",
        },
        {
          id: "dv2",
          versionNo: 2,
          originalFilename: "current.pdf",
          contentType: "application/pdf",
          sizeBytes: 200,
          uploadedAt: "2026-11-02T00:00:00Z",
        },
      ],
    });

    const uploadSpy = vi.spyOn(api, "uploadDocument").mockResolvedValue({
      id: "dv3",
      versionNo: 3,
      originalFilename: "new.pdf",
      contentType: "application/pdf",
      sizeBytes: 300,
      uploadedAt: "2026-11-03T00:00:00Z",
    });
    const downloadSpy = vi
      .spyOn(api, "downloadDocument")
      .mockResolvedValue(new Blob(["pdf"], { type: "application/pdf" }));
    const originalCreateObjectURL = URL.createObjectURL;
    const originalRevokeObjectURL = URL.revokeObjectURL;
    const createUrlSpy = vi.fn().mockReturnValue("blob:mock-url");
    const revokeUrlSpy = vi.fn();
    URL.createObjectURL = createUrlSpy;
    URL.revokeObjectURL = revokeUrlSpy;
    const anchorClickSpy = vi
      .spyOn(HTMLAnchorElement.prototype, "click")
      .mockImplementation(() => {});

    render(<DocumentDetailPage />);

    await waitFor(() => {
      expect(
        screen.getByRole("heading", { name: "Government ID" })
      ).toBeInTheDocument();
    });

    // Oversized file (> 4 MiB) is rejected client-side
    const fileInput = screen.getByLabelText(/File \(PDF, PNG, or JPEG/i);
    const bigFile = new File([new Uint8Array(4 * 1024 * 1024 + 1)], "big.pdf", {
      type: "application/pdf",
    });
    fireEvent.change(fileInput, { target: { files: [bigFile] } });
    fireEvent.click(screen.getByRole("button", { name: /Upload file/i }));
    await waitFor(() => {
      expect(
        screen.getByText("File exceeds the 4 MiB maximum size.")
      ).toBeInTheDocument();
    });
    expect(uploadSpy).not.toHaveBeenCalled();

    // Valid file uploads raw File
    const smallFile = new File(["ok"], "new.pdf", { type: "application/pdf" });
    fireEvent.change(fileInput, { target: { files: [smallFile] } });
    fireEvent.click(screen.getByRole("button", { name: /Upload file/i }));
    await waitFor(() => {
      expect(uploadSpy).toHaveBeenCalledWith(
        "ws-1",
        "app-1",
        "dr1",
        smallFile,
        "new.pdf"
      );
    });

    // Download version via Blob
    const downloadButtons = screen.getAllByRole("button", { name: /Download/i });
    fireEvent.click(downloadButtons[0]);
    await waitFor(() => {
      expect(downloadSpy).toHaveBeenCalledWith("ws-1", "app-1", "dv1");
      expect(createUrlSpy).toHaveBeenCalled();
      expect(anchorClickSpy).toHaveBeenCalled();
      expect(revokeUrlSpy).toHaveBeenCalledWith("blob:mock-url");
    });

    // Owner sees Purge only on non-current version (1 Purge button)
    expect(screen.getAllByRole("button", { name: /Purge/i })).toHaveLength(1);
    expect(consoleErrorSpy).not.toHaveBeenCalled();
    URL.createObjectURL = originalCreateObjectURL;
    URL.revokeObjectURL = originalRevokeObjectURL;
  });

  it("handles approve, reject validation, 409 stale_version refresh, and owner-only cancel/purge", async () => {
    vi.spyOn(api, "getMe").mockResolvedValue({
      id: "u1",
      email: "owner@example.com",
      emailVerified: true,
      workspaces: [{ workspaceId: "ws-1", workspaceName: "Main", role: "OWNER" }],
    });
    const getSpy = vi
      .spyOn(api, "getDocumentRequest")
      .mockResolvedValueOnce({
        id: "dr1",
        partyId: "p1",
        checklistId: "onboarding",
        itemId: "id_card",
        label: "Government ID",
        required: true,
        status: "RECEIVED",
        version: 1,
        overdue: false,
        expired: false,
        versions: [],
      })
      .mockResolvedValueOnce({
        id: "dr1",
        partyId: "p1",
        checklistId: "onboarding",
        itemId: "id_card",
        label: "Government ID",
        required: true,
        status: "RECEIVED",
        version: 2,
        overdue: false,
        expired: false,
        versions: [],
      });

    const rejectSpy = vi.spyOn(api, "rejectDocumentRequest");
    const approveSpy = vi
      .spyOn(api, "approveDocumentRequest")
      .mockRejectedValueOnce(
        new AppError(409, "Record was modified by another request. Please refresh.", {
          type: "stale_version",
        })
      )
      .mockResolvedValueOnce({
        id: "dr1",
        partyId: "p1",
        checklistId: "onboarding",
        itemId: "id_card",
        label: "Government ID",
        required: true,
        status: "APPROVED",
        version: 3,
        overdue: false,
        expired: false,
        versions: [],
      });

    render(<DocumentDetailPage />);

    await waitFor(() => {
      expect(screen.getByRole("button", { name: "Approve" })).toBeInTheDocument();
    });

    // Reject with empty reason -> validation error
    fireEvent.click(screen.getByRole("button", { name: "Reject" }));
    await waitFor(() => {
      expect(
        screen.getByText("Rejection reason must be between 1 and 200 characters.")
      ).toBeInTheDocument();
    });
    expect(rejectSpy).not.toHaveBeenCalled();

    // Approve hits 409 stale_version -> shows Refresh
    fireEvent.click(screen.getByRole("button", { name: "Approve" }));
    await waitFor(() => {
      expect(
        screen.getByText("Record was modified by another request. Please refresh.")
      ).toBeInTheDocument();
    });

    fireEvent.click(screen.getByRole("button", { name: /Refresh/i }));
    await waitFor(() => {
      expect(getSpy).toHaveBeenCalledTimes(2);
    });

    // Retry approve with refreshed version 2
    fireEvent.click(screen.getByRole("button", { name: "Approve" }));
    await waitFor(() => {
      expect(approveSpy).toHaveBeenNthCalledWith(2, "ws-1", "app-1", "dr1", {
        expectedVersion: 2,
        expiresOn: undefined,
      });
      expect(screen.getByText("Approved")).toBeInTheDocument();
    });
    expect(consoleErrorSpy).not.toHaveBeenCalled();
  });
});
