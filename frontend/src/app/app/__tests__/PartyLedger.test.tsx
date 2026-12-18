import React from "react";
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, screen, waitFor, fireEvent } from "@testing-library/react";
import PartyDetailPage from "../w/[workspaceId]/apps/[appId]/parties/[partyType]/[partyId]/page";
import * as api from "@/lib/api";
import { buildAppNavItems } from "@/lib/nav";

vi.mock("next/navigation", () => ({
  useParams: () => ({
    workspaceId: "ws-1",
    appId: "app-1",
    partyType: "tenant",
    partyId: "p1",
  }),
  useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
}));

const sampleForms: api.FormsResponse = {
  definitionVersion: 1,
  appName: "Rentals",
  timezone: "America/New_York",
  currency: "USD",
  partyTypes: [
    {
      id: "tenant",
      label: "Tenants",
      displayNameField: "full_name",
      listColumns: ["full_name"],
      fields: [{ id: "full_name", label: "Full name", type: "text", required: true }],
    },
  ],
  recordTypes: [],
  checklists: [],
  chargeSchedules: [],
};

const sampleParty: api.PartyRecord = {
  id: "p1",
  type: "tenant",
  displayName: "Ada Lovelace",
  version: 1,
  archived: false,
  remindersPaused: false,
  data: { full_name: "Ada Lovelace" },
};

describe("PartyLedger", () => {
  let consoleErrorSpy: ReturnType<typeof vi.spyOn>;

  beforeEach(() => {
    vi.clearAllMocks();
    consoleErrorSpy = vi.spyOn(console, "error").mockImplementation(() => {});
  });

  afterEach(() => {
    consoleErrorSpy.mockRestore();
  });

  it("renders summary totals, paginated entries, and creates a manual charge with Idempotency-Key and pending disable", async () => {
    vi.spyOn(api, "getForms").mockResolvedValue(sampleForms);
    vi.spyOn(api, "getParty").mockResolvedValue(sampleParty);
    const ledgerSpy = vi
      .spyOn(api, "getPartyLedger")
      .mockResolvedValueOnce({
        items: [
          {
            id: "e1",
            chargeId: "c1",
            entryType: "CHARGE",
            label: "November Rent",
            amountCents: 120000,
            currency: "USD",
            dueDate: "2026-11-01",
          },
        ],
        summary: {
          totalChargedCents: 120000,
          totalPaidCents: 50000,
          balanceCents: 70000,
        },
        page: 0,
        size: 20,
        total: 1,
      })
      .mockResolvedValueOnce({
        items: [
          {
            id: "e1",
            chargeId: "c1",
            entryType: "CHARGE",
            label: "November Rent",
            amountCents: 120000,
            currency: "USD",
            dueDate: "2026-11-01",
          },
          {
            id: "e2",
            chargeId: "c2",
            entryType: "CHARGE",
            label: "Late Fee",
            amountCents: 5000,
            currency: "USD",
            dueDate: "2026-11-06",
          },
        ],
        summary: {
          totalChargedCents: 125000,
          totalPaidCents: 50000,
          balanceCents: 75000,
        },
        page: 0,
        size: 20,
        total: 2,
      });

    let resolveCreate!: (val: api.EntryItem) => void;
    const createSpy = vi.spyOn(api, "createCharge").mockReturnValue(
      new Promise((res) => {
        resolveCreate = res;
      })
    );

    render(<PartyDetailPage />);

    await waitFor(() => {
      expect(screen.getAllByText("$1,200.00").length).toBeGreaterThanOrEqual(1);
    });
    expect(screen.getByText("$500.00")).toBeInTheDocument();
    expect(screen.getByText("$700.00")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "November Rent" })).toHaveAttribute(
      "href",
      "/app/w/ws-1/apps/app-1/charges/c1"
    );

    // Invalid empty submit -> validation error
    fireEvent.click(screen.getByRole("button", { name: "Add charge" }));
    await waitFor(() => {
      expect(
        screen.getByText("Charge label must be between 1 and 200 characters.")
      ).toBeInTheDocument();
    });
    expect(createSpy).not.toHaveBeenCalled();

    // Valid submit -> pending disable and Idempotency-Key
    fireEvent.change(screen.getByLabelText(/Label/i), {
      target: { value: "Late Fee" },
    });
    fireEvent.change(screen.getByLabelText(/Amount/i), {
      target: { value: "50.00" },
    });
    fireEvent.change(screen.getByLabelText(/Due date/i), {
      target: { value: "2026-11-06" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Add charge" }));

    await waitFor(() => {
      expect(screen.getByRole("button", { name: "Adding..." })).toBeDisabled();
    });
    expect(createSpy).toHaveBeenCalledWith(
      "ws-1",
      "app-1",
      "p1",
      { label: "Late Fee", amountCents: 5000, dueDate: "2026-11-06" },
      expect.any(String)
    );

    resolveCreate({
      id: "e2",
      chargeId: "c2",
      entryType: "CHARGE",
      label: "Late Fee",
      amountCents: 5000,
      currency: "USD",
      dueDate: "2026-11-06",
    });

    await waitFor(() => {
      expect(ledgerSpy).toHaveBeenCalledTimes(2);
      expect(screen.getByText("$1,250.00")).toBeInTheDocument();
      expect(screen.getByText("$750.00")).toBeInTheDocument();
    });
    expect(consoleErrorSpy).not.toHaveBeenCalled();
  });

  it("hidesLedgerWhenLedgerModeIsHiddenAndLabelsPayroll", async () => {
    const hiddenNav = buildAppNavItems(
      {
        partyTypes: [{ id: "employee", label: "Employees" }],
        chargeSchedules: [],
        checklists: [],
        ledgerMode: "hidden",
      },
      "ws-1",
      "app-1"
    );
    expect(hiddenNav.some((item) => item.screen === "charges")).toBe(false);

    const payrollNav = buildAppNavItems(
      {
        partyTypes: [{ id: "employee", label: "Employees" }],
        chargeSchedules: [],
        checklists: [],
        ledgerMode: "payroll",
      },
      "ws-1",
      "app-1"
    );
    expect(payrollNav.find((item) => item.screen === "charges")?.label).toBe(
      "Payroll"
    );

    vi.spyOn(api, "getForms").mockResolvedValueOnce({
      ...sampleForms,
      ledgerMode: "hidden",
    });
    vi.spyOn(api, "getParty").mockResolvedValueOnce({
      id: "p1",
      type: "tenant",
      displayName: "Ada Lovelace",
      version: 1,
      archived: false,
      remindersPaused: false,
      data: { full_name: "Ada Lovelace" },
    });
    vi.spyOn(api, "listPartyDocumentRequests").mockResolvedValueOnce([]);

    const { unmount } = render(<PartyDetailPage />);
    await waitFor(() => {
      expect(
        screen.getByRole("heading", { name: "Ada Lovelace" })
      ).toBeInTheDocument();
    });
    expect(screen.queryByText("Ledger")).not.toBeInTheDocument();
    unmount();

    vi.spyOn(api, "getForms").mockResolvedValueOnce({
      ...sampleForms,
      ledgerMode: "payroll",
    });
    vi.spyOn(api, "getParty").mockResolvedValueOnce({
      id: "p1",
      type: "tenant",
      displayName: "Ada Lovelace",
      version: 1,
      archived: false,
      remindersPaused: false,
      data: { full_name: "Ada Lovelace" },
    });
    vi.spyOn(api, "getPartyLedger").mockResolvedValueOnce({
      items: [],
      summary: { totalChargedCents: 0, totalPaidCents: 0, balanceCents: 0 },
      page: 0,
      size: 20,
      total: 0,
    });
    vi.spyOn(api, "listPartyDocumentRequests").mockResolvedValueOnce([]);

    render(<PartyDetailPage />);
    await waitFor(() => {
      expect(
        screen.getByText("Payroll & Reimbursements")
      ).toBeInTheDocument();
    });
    expect(screen.getByText("Total accrued")).toBeInTheDocument();
    expect(consoleErrorSpy).not.toHaveBeenCalled();
  });
});
