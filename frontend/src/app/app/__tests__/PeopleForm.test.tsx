import React from "react";
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, screen, waitFor, fireEvent } from "@testing-library/react";
import NewPartyPage from "../w/[workspaceId]/apps/[appId]/parties/[partyType]/new/page";
import PartyDetailPage from "../w/[workspaceId]/apps/[appId]/parties/[partyType]/[partyId]/page";
import * as api from "@/lib/api";
import { AppError } from "@/lib/api";

const mockPush = vi.fn();

vi.mock("next/navigation", () => ({
  useParams: () => ({
    workspaceId: "ws-1",
    appId: "app-1",
    partyType: "tenant",
    partyId: "p1",
  }),
  useRouter: () => ({ push: mockPush, replace: vi.fn() }),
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
      fields: [
        {
          id: "full_name",
          label: "Full name",
          type: "text",
          required: true,
          constraints: { minLength: 2, maxLength: 50 },
        },
        {
          id: "monthly_rent",
          label: "Monthly rent",
          type: "money",
          required: false,
        },
        {
          id: "legacy_code",
          label: "Legacy code",
          type: "text",
          required: false,
          hidden: true,
          readOnly: true,
        },
      ],
    },
  ],
  recordTypes: [],
  checklists: [],
  chargeSchedules: [],
};

describe("PeopleForm", () => {
  let consoleErrorSpy: ReturnType<typeof vi.spyOn>;

  beforeEach(() => {
    vi.clearAllMocks();
    consoleErrorSpy = vi.spyOn(console, "error").mockImplementation(() => {});
  });

  afterEach(() => {
    consoleErrorSpy.mockRestore();
  });

  it("create omits hidden fields, validates /forms constraints, and disables submit while pending", async () => {
    vi.spyOn(api, "getForms").mockResolvedValue(sampleForms);

    let resolveCreate!: (val: api.PartyRecord) => void;
    const createSpy = vi.spyOn(api, "createParty").mockReturnValue(
      new Promise((res) => {
        resolveCreate = res;
      })
    );

    render(<NewPartyPage />);

    await waitFor(() => {
      expect(screen.getByLabelText(/Full name/i)).toBeInTheDocument();
    });

    // Hidden field must not be rendered in create form
    expect(screen.queryByLabelText(/Legacy code/i)).not.toBeInTheDocument();

    // Submit empty -> required error
    fireEvent.click(screen.getByRole("button", { name: "Create" }));
    await waitFor(() => {
      expect(screen.getByText("Full name is required.")).toBeInTheDocument();
    });
    expect(createSpy).not.toHaveBeenCalled();

    // Too short -> minLength error
    fireEvent.change(screen.getByLabelText(/Full name/i), {
      target: { value: "A" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Create" }));
    await waitFor(() => {
      expect(
        screen.getByText("Full name must be at least 2 characters.")
      ).toBeInTheDocument();
    });
    expect(createSpy).not.toHaveBeenCalled();

    // Valid submit -> disables button while pending and navigates on resolve
    fireEvent.change(screen.getByLabelText(/Full name/i), {
      target: { value: "Ada Lovelace" },
    });
    fireEvent.change(screen.getByLabelText(/Monthly rent/i), {
      target: { value: "1250.00" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Create" }));

    await waitFor(() => {
      expect(screen.getByRole("button", { name: "Saving..." })).toBeDisabled();
    });
    expect(createSpy).toHaveBeenCalledWith("ws-1", "app-1", {
      type: "tenant",
      data: { full_name: "Ada Lovelace", monthly_rent: 125000 },
    });

    resolveCreate({
      id: "p-new",
      type: "tenant",
      displayName: "Ada Lovelace",
      version: 1,
      archived: false,
      remindersPaused: false,
      data: { full_name: "Ada Lovelace", monthly_rent: 125000 },
    });

    await waitFor(() => {
      expect(mockPush).toHaveBeenCalledWith(
        "/app/w/ws-1/apps/app-1/parties/tenant/p-new"
      );
    });
    expect(consoleErrorSpy).not.toHaveBeenCalled();
  });

  it("edit sends expectedVersion, handles 409 stale_version with refresh, and supports archive/restore", async () => {
    vi.spyOn(api, "getForms").mockResolvedValue(sampleForms);
    const getPartySpy = vi
      .spyOn(api, "getParty")
      .mockResolvedValueOnce({
        id: "p1",
        type: "tenant",
        displayName: "Ada Lovelace",
        version: 3,
        archived: false,
        remindersPaused: false,
        data: {
          full_name: "Ada Lovelace",
          monthly_rent: 125000,
          legacy_code: "OLD-42",
        },
      })
      .mockResolvedValueOnce({
        id: "p1",
        type: "tenant",
        displayName: "Ada Lovelace (Fresh)",
        version: 4,
        archived: false,
        remindersPaused: false,
        data: {
          full_name: "Ada Lovelace (Fresh)",
          monthly_rent: 130000,
          legacy_code: "OLD-42",
        },
      });

    const updateSpy = vi
      .spyOn(api, "updateParty")
      .mockRejectedValueOnce(
        new AppError(409, "Record was modified by another request. Please refresh.", {
          type: "stale_version",
        })
      )
      .mockResolvedValueOnce({
        id: "p1",
        type: "tenant",
        displayName: "Ada Updated",
        version: 5,
        archived: false,
        remindersPaused: false,
        data: {
          full_name: "Ada Updated",
          monthly_rent: 130000,
          legacy_code: "OLD-42",
        },
      });

    const archiveSpy = vi.spyOn(api, "archiveParty").mockResolvedValue({
      id: "p1",
      type: "tenant",
      displayName: "Ada Updated",
      version: 6,
      archived: true,
      remindersPaused: false,
      data: { full_name: "Ada Updated", monthly_rent: 130000 },
    });

    const restoreSpy = vi.spyOn(api, "restoreParty").mockResolvedValue({
      id: "p1",
      type: "tenant",
      displayName: "Ada Updated",
      version: 7,
      archived: false,
      remindersPaused: false,
      data: { full_name: "Ada Updated", monthly_rent: 130000 },
    });

    render(<PartyDetailPage />);

    await waitFor(() => {
      expect(screen.getByRole("heading", { name: "Ada Lovelace" })).toBeInTheDocument();
    });

    // Archived/hidden field is shown read-only in detail view
    expect(screen.getByText(/Legacy code/i)).toBeInTheDocument();
    expect(screen.getByText("OLD-42")).toBeInTheDocument();

    // Enter edit mode
    fireEvent.click(screen.getByRole("button", { name: /Edit/i }));
    expect(screen.queryByLabelText(/Legacy code/i)).not.toBeInTheDocument();

    fireEvent.change(screen.getByLabelText(/Full name/i), {
      target: { value: "Ada Updated" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Save changes" }));

    await waitFor(() => {
      expect(updateSpy).toHaveBeenCalledWith("ws-1", "app-1", "p1", {
        expectedVersion: 3,
        data: { full_name: "Ada Updated", monthly_rent: 125000 },
      });
    });

    // 409 stale_version shows conflict + Refresh button
    await waitFor(() => {
      expect(
        screen.getByText("Record was modified by another request. Please refresh.")
      ).toBeInTheDocument();
    });
    fireEvent.click(screen.getByRole("button", { name: /Refresh/i }));

    await waitFor(() => {
      expect(getPartySpy).toHaveBeenCalledTimes(2);
      expect(screen.getByRole("heading", { name: "Ada Lovelace (Fresh)" })).toBeInTheDocument();
    });

    // Save with refreshed version 4
    fireEvent.change(screen.getByLabelText(/Full name/i), {
      target: { value: "Ada Updated" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Save changes" }));

    await waitFor(() => {
      expect(updateSpy).toHaveBeenNthCalledWith(2, "ws-1", "app-1", "p1", {
        expectedVersion: 4,
        data: { full_name: "Ada Updated", monthly_rent: 130000 },
      });
    });

    await waitFor(() => {
      expect(screen.getByRole("heading", { name: "Ada Updated" })).toBeInTheDocument();
    });

    // Archive and Restore
    fireEvent.click(screen.getByRole("button", { name: /Archive/i }));
    await waitFor(() => {
      expect(archiveSpy).toHaveBeenCalledWith("ws-1", "app-1", "p1");
      expect(screen.getByRole("button", { name: /Restore/i })).toBeInTheDocument();
    });

    fireEvent.click(screen.getByRole("button", { name: /Restore/i }));
    await waitFor(() => {
      expect(restoreSpy).toHaveBeenCalledWith("ws-1", "app-1", "p1");
      expect(screen.getByRole("button", { name: /Archive/i })).toBeInTheDocument();
    });
    expect(consoleErrorSpy).not.toHaveBeenCalled();
  });
});
