import React from "react";
import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, waitFor, fireEvent } from "@testing-library/react";
import PortalPartyDetailPage from "../../portal/[partyId]/page";
import * as api from "@/lib/api";

const mockPush = vi.fn();

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: mockPush, replace: vi.fn() }),
  useParams: () => ({ partyId: "p1" }),
}));

describe("PortalPartyDetailPage", () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    mockPush.mockReset();
  });

  it("portalDetailShowsChargesDocumentsAndUploadsFile", async () => {
    const getSummarySpy = vi
      .spyOn(api, "getPortalPartySummary")
      .mockResolvedValueOnce({
        party: {
          partyId: "p1",
          workspaceId: "w1",
          appId: "a1",
          appName: "Oak Street Rentals",
          partyType: "tenant",
          displayName: "Alice Tenant",
          currency: "USD",
        },
        ledgerSummary: {
          totalChargedCents: 120000,
          totalPaidCents: 0,
          balanceCents: 120000,
        },
        charges: [
          {
            id: "c1",
            label: "December Rent",
            amountCents: 120000,
            outstandingCents: 120000,
            currency: "USD",
            dueDate: "2026-12-01",
            status: "OVERDUE",
          },
        ],
        documentRequests: [
          {
            requestId: "r1",
            label: "Government ID",
            status: "PENDING",
            dueDate: "2026-12-20",
            required: true,
            versions: [],
          },
        ],
      })
      .mockResolvedValueOnce({
        party: {
          partyId: "p1",
          workspaceId: "w1",
          appId: "a1",
          appName: "Oak Street Rentals",
          partyType: "tenant",
          displayName: "Alice Tenant",
          currency: "USD",
        },
        ledgerSummary: {
          totalChargedCents: 120000,
          totalPaidCents: 0,
          balanceCents: 120000,
        },
        charges: [],
        documentRequests: [
          {
            requestId: "r1",
            label: "Government ID",
            status: "RECEIVED",
            dueDate: "2026-12-20",
            required: true,
            versions: [
              {
                id: "v1",
                versionNo: 1,
                originalFilename: "id.pdf",
                contentType: "application/pdf",
                sizeBytes: 12,
                uploadedAt: "2026-12-17T00:00:00Z",
              },
            ],
          },
        ],
      });

    const uploadSpy = vi.spyOn(api, "uploadPortalDocument").mockResolvedValue({
      id: "v1",
      versionNo: 1,
      originalFilename: "id.pdf",
      contentType: "application/pdf",
      sizeBytes: 12,
      uploadedAt: "2026-12-17T00:00:00Z",
    });

    render(<PortalPartyDetailPage />);

    await waitFor(() => {
      expect(screen.getByText("December Rent")).toBeInTheDocument();
      expect(screen.getByText("Government ID")).toBeInTheDocument();
      expect(screen.getByText("Overdue")).toBeInTheDocument();
    });

    const fileInput = screen.getByLabelText("Upload Government ID");
    const file = new File(["%PDF-1.4"], "id.pdf", { type: "application/pdf" });
    fireEvent.change(fileInput, { target: { files: [file] } });

    await waitFor(() => {
      expect(uploadSpy).toHaveBeenCalledWith("p1", "r1", file, "id.pdf");
      expect(getSummarySpy).toHaveBeenCalledTimes(2);
      expect(screen.getByText(/v1: id\.pdf/)).toBeInTheDocument();
    });
  });

  it("portalDetailRendersOwnProfileFieldsAndHidesHiddenLedger", async () => {
    vi.spyOn(api, "getPortalPartySummary").mockResolvedValueOnce({
      party: {
        partyId: "p1",
        workspaceId: "w1",
        appId: "a1",
        appName: "HR Portal",
        partyType: "employee",
        displayName: "Jordan Lee",
        currency: "USD",
      },
      ledgerMode: "hidden",
      hasChecklists: false,
      profileFields: [
        { id: "department", label: "Department", type: "select", value: "Engineering" },
        { id: "start_date", label: "Start Date", type: "date", value: "2026-01-15" },
      ],
      ledgerSummary: {
        totalChargedCents: 0,
        totalPaidCents: 0,
        balanceCents: 0,
      },
      charges: [],
      documentRequests: [],
    });

    render(<PortalPartyDetailPage />);

    await waitFor(() => {
      expect(screen.getByText("Your Details")).toBeInTheDocument();
    });
    expect(screen.getByText("Department")).toBeInTheDocument();
    expect(screen.getByText("Engineering")).toBeInTheDocument();
    expect(screen.getByText("Start Date")).toBeInTheDocument();
    expect(screen.getByText("2026-01-15")).toBeInTheDocument();
    expect(screen.queryByText("Balance & Charges")).not.toBeInTheDocument();
    expect(screen.queryByText("Document Requests")).not.toBeInTheDocument();
  });
});
