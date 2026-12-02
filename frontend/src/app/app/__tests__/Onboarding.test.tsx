import React from "react";
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, screen, waitFor, fireEvent } from "@testing-library/react";
import { AppOnboardingCard } from "@/components/shared/AppOnboardingCard";
import * as api from "@/lib/api";

describe("Onboarding", () => {
  let consoleErrorSpy: ReturnType<typeof vi.spyOn>;

  beforeEach(() => {
    vi.clearAllMocks();
    window.sessionStorage.clear();
    consoleErrorSpy = vi.spyOn(console, "error").mockImplementation(() => {});
  });

  afterEach(() => {
    consoleErrorSpy.mockRestore();
  });

  it("shows card when total === 0, dismisses via sessionStorage, and hides when total > 0", async () => {
    vi.spyOn(api, "listParties")
      .mockResolvedValueOnce({ items: [], page: 0, size: 1, total: 0 })
      .mockResolvedValueOnce({
        items: [
          {
            id: "p1",
            type: "tenant",
            displayName: "Ada",
            version: 1,
            archived: false,
            remindersPaused: false,
            data: {},
          },
        ],
        page: 0,
        size: 1,
        total: 1,
      });
    vi.spyOn(api, "getForms").mockResolvedValue({
      definitionVersion: 1,
      appName: "Rentals",
      timezone: "America/New_York",
      currency: "USD",
      partyTypes: [
        {
          id: "tenant",
          label: "Tenants",
          displayNameField: "full_name",
          fields: [{ id: "full_name", label: "Full name", type: "text", required: true }],
        },
      ],
      recordTypes: [],
      checklists: [],
      chargeSchedules: [{ id: "rent", label: "Monthly Rent" }],
    });
    vi.spyOn(api, "getMe").mockResolvedValue({
      id: "u1",
      email: "staff@example.com",
      emailVerified: true,
      workspaces: [{ workspaceId: "ws-1", workspaceName: "Main", role: "STAFF" }],
    });

    const { unmount } = render(
      <AppOnboardingCard workspaceId="ws-1" appId="app-1" />
    );

    await waitFor(() => {
      expect(
        screen.getByText("Get started with Rentals")
      ).toBeInTheDocument();
    });
    expect(
      screen.queryByRole("button", { name: /Load sample data/i })
    ).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Dismiss" }));
    expect(
      screen.queryByText("Get started with Rentals")
    ).not.toBeInTheDocument();
    expect(window.sessionStorage.getItem("fw_onboarding_dismissed_app-1")).toBe("1");
    unmount();

    window.sessionStorage.clear();
    render(<AppOnboardingCard workspaceId="ws-1" appId="app-1" />);
    await waitFor(() => {
      expect(api.listParties).toHaveBeenCalledTimes(2);
    });
    expect(
      screen.queryByText("Get started with Rentals")
    ).not.toBeInTheDocument();
    expect(consoleErrorSpy).not.toHaveBeenCalled();
  });

  it("OWNER Load sample data calls createParty, createCharge, and onSeeded", async () => {
    vi.spyOn(api, "listParties").mockResolvedValue({
      items: [],
      page: 0,
      size: 1,
      total: 0,
    });
    vi.spyOn(api, "getForms").mockResolvedValue({
      definitionVersion: 1,
      appName: "Rentals",
      timezone: "America/New_York",
      currency: "USD",
      partyTypes: [
        {
          id: "tenant",
          label: "Tenants",
          displayNameField: "full_name",
          fields: [
            { id: "full_name", label: "Full name", type: "text", required: true },
            { id: "email", label: "Email", type: "email", required: true },
          ],
        },
      ],
      recordTypes: [],
      checklists: [],
      chargeSchedules: [{ id: "rent", label: "Monthly Rent" }],
    });
    vi.spyOn(api, "getMe").mockResolvedValue({
      id: "u1",
      email: "owner@example.com",
      emailVerified: true,
      workspaces: [{ workspaceId: "ws-1", workspaceName: "Main", role: "OWNER" }],
    });

    const createPartySpy = vi.spyOn(api, "createParty").mockResolvedValue({
      id: "p-sample",
      type: "tenant",
      displayName: "Sample Person",
      version: 1,
      archived: false,
      remindersPaused: false,
      data: { full_name: "Sample Person", email: "sample@example.com" },
    });
    const createChargeSpy = vi.spyOn(api, "createCharge").mockResolvedValue({
      id: "e-sample",
      entryType: "CHARGE",
      amountCents: 100000,
      currency: "USD",
    });
    const onSeeded = vi.fn();

    render(
      <AppOnboardingCard
        workspaceId="ws-1"
        appId="app-1"
        onSeeded={onSeeded}
      />
    );

    await waitFor(() => {
      expect(
        screen.getByRole("button", { name: /Load sample data/i })
      ).toBeInTheDocument();
    });

    fireEvent.click(screen.getByRole("button", { name: /Load sample data/i }));

    await waitFor(() => {
      expect(createPartySpy).toHaveBeenCalledWith("ws-1", "app-1", {
        type: "tenant",
        data: { full_name: "Sample Person", email: "sample@example.com" },
      });
      expect(createChargeSpy).toHaveBeenCalledWith(
        "ws-1",
        "app-1",
        "p-sample",
        {
          label: "Sample Charge",
          amountCents: 100000,
          dueDate: "2026-12-01",
        },
        expect.any(String)
      );
      expect(onSeeded).toHaveBeenCalled();
    });
    expect(consoleErrorSpy).not.toHaveBeenCalled();
  });
});
