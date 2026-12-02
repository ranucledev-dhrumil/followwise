import React from "react";
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, screen, waitFor, fireEvent } from "@testing-library/react";
import PartyDetailPage from "../w/[workspaceId]/apps/[appId]/parties/[partyType]/[partyId]/page";
import * as api from "@/lib/api";
import { AppError } from "@/lib/api";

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

describe("PartyReminders", () => {
  let consoleErrorSpy: ReturnType<typeof vi.spyOn>;

  beforeEach(() => {
    vi.clearAllMocks();
    consoleErrorSpy = vi.spyOn(console, "error").mockImplementation(() => {});
  });

  afterEach(() => {
    consoleErrorSpy.mockRestore();
  });

  it("pauses and resumes party reminders with expectedVersion and handles 409 stale_version", async () => {
    vi.spyOn(api, "getForms").mockResolvedValue(sampleForms);
    vi.spyOn(api, "getPartyLedger").mockResolvedValue({
      items: [],
      summary: { totalChargedCents: 0, totalPaidCents: 0, balanceCents: 0 },
      page: 0,
      size: 20,
      total: 0,
    });
    vi.spyOn(api, "listPartyDocumentRequests").mockResolvedValue([]);

    const getPartySpy = vi
      .spyOn(api, "getParty")
      .mockResolvedValueOnce({
        id: "p1",
        type: "tenant",
        displayName: "Ada Lovelace",
        version: 1,
        archived: false,
        remindersPaused: false,
        data: { full_name: "Ada Lovelace" },
      })
      .mockResolvedValueOnce({
        id: "p1",
        type: "tenant",
        displayName: "Ada Lovelace",
        version: 2,
        archived: false,
        remindersPaused: false,
        data: { full_name: "Ada Lovelace" },
      });

    const pauseSpy = vi
      .spyOn(api, "pausePartyReminders")
      .mockRejectedValueOnce(
        new AppError(409, "Record was modified by another request. Please refresh.", {
          type: "stale_version",
        })
      )
      .mockResolvedValueOnce({
        id: "p1",
        type: "tenant",
        displayName: "Ada Lovelace",
        version: 3,
        archived: false,
        remindersPaused: true,
        data: { full_name: "Ada Lovelace" },
      });

    const resumeSpy = vi
      .spyOn(api, "resumePartyReminders")
      .mockResolvedValueOnce({
        id: "p1",
        type: "tenant",
        displayName: "Ada Lovelace",
        version: 4,
        archived: false,
        remindersPaused: false,
        data: { full_name: "Ada Lovelace" },
      });

    render(<PartyDetailPage />);

    await waitFor(() => {
      expect(
        screen.getByRole("button", { name: "Pause reminders" })
      ).toBeInTheDocument();
    });

    // First attempt hits 409 stale_version
    fireEvent.click(screen.getByRole("button", { name: "Pause reminders" }));
    await waitFor(() => {
      expect(pauseSpy).toHaveBeenCalledWith("ws-1", "app-1", "p1", 1);
      expect(
        screen.getByText("Record was modified by another request. Please refresh.")
      ).toBeInTheDocument();
    });

    // Click Refresh -> loads version 2
    fireEvent.click(screen.getByRole("button", { name: /Refresh/i }));
    await waitFor(() => {
      expect(getPartySpy).toHaveBeenCalledTimes(2);
    });

    // Pause with version 2 -> Paused
    fireEvent.click(screen.getByRole("button", { name: "Pause reminders" }));
    await waitFor(() => {
      expect(pauseSpy).toHaveBeenNthCalledWith(2, "ws-1", "app-1", "p1", 2);
      expect(screen.getByText("Paused")).toBeInTheDocument();
      expect(
        screen.getByRole("button", { name: "Resume reminders" })
      ).toBeInTheDocument();
    });

    // Resume with version 3 -> Active
    fireEvent.click(screen.getByRole("button", { name: "Resume reminders" }));
    await waitFor(() => {
      expect(resumeSpy).toHaveBeenCalledWith("ws-1", "app-1", "p1", 3);
      expect(
        screen.getByRole("button", { name: "Pause reminders" })
      ).toBeInTheDocument();
    });
    expect(consoleErrorSpy).not.toHaveBeenCalled();
  });
});
