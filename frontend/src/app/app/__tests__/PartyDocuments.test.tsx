import React from "react";
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, screen, waitFor, fireEvent } from "@testing-library/react";
import PartyDetailPage from "../w/[workspaceId]/apps/[appId]/parties/[partyType]/[partyId]/page";
import * as api from "@/lib/api";

vi.mock("next/navigation", () => ({
  useParams: () => ({
    workspaceId: "ws-1",
    appId: "app-1",
    partyType: "client",
    partyId: "p1",
  }),
  useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
}));

const sampleForms: api.FormsResponse = {
  definitionVersion: 1,
  appName: "Client Tracker",
  timezone: "America/New_York",
  currency: "USD",
  partyTypes: [
    {
      id: "client",
      label: "Clients",
      displayNameField: "full_name",
      listColumns: ["full_name"],
      fields: [{ id: "full_name", label: "Full name", type: "text", required: true }],
    },
  ],
  recordTypes: [],
  checklists: [
    { id: "client_onboarding", label: "Client Onboarding", partyType: "client", items: [] },
    { id: "tenant_docs", label: "Tenant Docs", partyType: "tenant", items: [] },
  ],
  chargeSchedules: [],
};

const sampleParty: api.PartyRecord = {
  id: "p1",
  type: "client",
  displayName: "Grace Hopper",
  version: 1,
  archived: false,
  remindersPaused: false,
  data: { full_name: "Grace Hopper" },
};

describe("PartyDocuments", () => {
  let consoleErrorSpy: ReturnType<typeof vi.spyOn>;

  beforeEach(() => {
    vi.clearAllMocks();
    consoleErrorSpy = vi.spyOn(console, "error").mockImplementation(() => {});
  });

  afterEach(() => {
    consoleErrorSpy.mockRestore();
  });

  it("filters checklists by partyType, assigns checklist with summary, disables while pending, and renders party requests", async () => {
    vi.spyOn(api, "getForms").mockResolvedValue(sampleForms);
    vi.spyOn(api, "getParty").mockResolvedValue(sampleParty);
    vi.spyOn(api, "getPartyLedger").mockResolvedValue({
      items: [],
      summary: { totalChargedCents: 0, totalPaidCents: 0, balanceCents: 0 },
      page: 0,
      size: 20,
      total: 0,
    });
    const listDocsSpy = vi
      .spyOn(api, "listPartyDocumentRequests")
      .mockResolvedValueOnce([])
      .mockResolvedValueOnce([
        {
          id: "dr1",
          partyId: "p1",
          checklistId: "client_onboarding",
          itemId: "id_card",
          label: "Government ID",
          required: true,
          status: "PENDING",
          version: 1,
          overdue: false,
          expired: false,
          dueDate: "2026-12-10",
        },
      ]);

    let resolveAssign!: (val: api.AssignChecklistResult) => void;
    const assignSpy = vi.spyOn(api, "assignChecklist").mockReturnValue(
      new Promise((res) => {
        resolveAssign = res;
      })
    );

    render(<PartyDetailPage />);

    await waitFor(() => {
      expect(screen.getByLabelText("Assign checklist")).toBeInTheDocument();
    });

    // Only matching partyType ("client") checklist is offered
    expect(
      screen.getByRole("option", { name: "Client Onboarding" })
    ).toBeInTheDocument();
    expect(
      screen.queryByRole("option", { name: "Tenant Docs" })
    ).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Assign" }));
    await waitFor(() => {
      expect(
        screen.getByRole("button", { name: "Assigning..." })
      ).toBeDisabled();
    });
    expect(assignSpy).toHaveBeenCalledWith(
      "ws-1",
      "app-1",
      "p1",
      "client_onboarding"
    );

    resolveAssign({
      created: [
        {
          id: "dr1",
          partyId: "p1",
          checklistId: "client_onboarding",
          itemId: "id_card",
          label: "Government ID",
          required: true,
          status: "PENDING",
          version: 1,
          overdue: false,
          expired: false,
          dueDate: "2026-12-10",
        },
      ],
      skippedExisting: 1,
    });

    await waitFor(() => {
      expect(listDocsSpy).toHaveBeenCalledTimes(2);
      expect(
        screen.getByText(/Assigned: 1 created · 1 already assigned/i)
      ).toBeInTheDocument();
      expect(
        screen.getByRole("link", { name: "Government ID" })
      ).toHaveAttribute("href", "/app/w/ws-1/apps/app-1/documents/dr1");
    });
    expect(consoleErrorSpy).not.toHaveBeenCalled();
  });
});
