import React from "react";
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, screen, waitFor, fireEvent } from "@testing-library/react";
import RemindersPage from "../w/[workspaceId]/apps/[appId]/reminders/page";
import * as api from "@/lib/api";

vi.mock("next/navigation", () => ({
  useParams: () => ({ workspaceId: "ws-1", appId: "app-1" }),
  useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
}));

describe("RemindersPage", () => {
  let consoleErrorSpy: ReturnType<typeof vi.spyOn>;

  beforeEach(() => {
    vi.clearAllMocks();
    consoleErrorSpy = vi.spyOn(console, "error").mockImplementation(() => {});
  });

  afterEach(() => {
    consoleErrorSpy.mockRestore();
  });

  it("OWNER sees enable/disable toggle and global-off notice; STAFF sees status without toggle", async () => {
    vi.spyOn(api, "getApp").mockResolvedValue({
      id: "app-1",
      workspaceId: "ws-1",
      name: "Rentals",
      templateKey: "rental-property-manager",
      currentVersion: 1,
      remindersEnabled: false,
    });
    vi.spyOn(api, "getMe")
      .mockResolvedValueOnce({
        id: "u1",
        email: "staff@example.com",
        emailVerified: true,
        workspaces: [{ workspaceId: "ws-1", workspaceName: "Main", role: "STAFF" }],
      })
      .mockResolvedValueOnce({
        id: "u2",
        email: "owner@example.com",
        emailVerified: true,
        workspaces: [{ workspaceId: "ws-1", workspaceName: "Main", role: "OWNER" }],
      });
    vi.spyOn(api, "getReminderPreview").mockResolvedValue({
      remindersEnabled: false,
      blockedByBacklog: false,
      capReached: false,
      scanLimitReached: false,
      items: [
        {
          ruleId: "rent_due",
          partyId: "p1",
          partyDisplayName: "Ada Lovelace",
          messageKey: "charge_due_soon",
          scheduledFor: "2026-12-01",
          recipientKind: "PARTY",
        },
      ],
    });
    const historySpy = vi.spyOn(api, "listReminderEvents").mockResolvedValue([
      {
        id: "ev1",
        partyId: "p1",
        ruleId: "rent_due",
        recipientKind: "PARTY",
        scheduledFor: "2026-11-30",
        status: "QUEUED",
        messageKey: "charge_due_soon",
      },
    ]);

    const { unmount } = render(<RemindersPage />);
    await waitFor(() => {
      expect(screen.getByText("Disabled")).toBeInTheDocument();
    });
    expect(
      screen.getByText(/Global reminders are currently turned off/i)
    ).toBeInTheDocument();
    expect(screen.getByText(/Ada Lovelace/i)).toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: /Enable reminders/i })
    ).not.toBeInTheDocument();
    unmount();

    const enableSpy = vi
      .spyOn(api, "enableAppReminders")
      .mockResolvedValue({ remindersEnabled: true });
    const disableSpy = vi
      .spyOn(api, "disableAppReminders")
      .mockResolvedValue({ remindersEnabled: false });

    render(<RemindersPage />);
    await waitFor(() => {
      expect(
        screen.getByRole("button", { name: "Enable reminders" })
      ).toBeInTheDocument();
    });

    fireEvent.click(screen.getByRole("button", { name: "Enable reminders" }));
    await waitFor(() => {
      expect(enableSpy).toHaveBeenCalledWith("ws-1", "app-1");
      expect(screen.getByText("Enabled")).toBeInTheDocument();
    });

    fireEvent.click(screen.getByRole("button", { name: "Disable reminders" }));
    await waitFor(() => {
      expect(disableSpy).toHaveBeenCalledWith("ws-1", "app-1");
      expect(screen.getByText("Disabled")).toBeInTheDocument();
    });

    fireEvent.change(screen.getByLabelText("History status filter"), {
      target: { value: "SKIPPED" },
    });
    await waitFor(() => {
      expect(historySpy).toHaveBeenCalledWith("ws-1", "app-1", {
        status: "SKIPPED",
        page: 0,
        size: 20,
      });
    });
    expect(consoleErrorSpy).not.toHaveBeenCalled();
  });
});
