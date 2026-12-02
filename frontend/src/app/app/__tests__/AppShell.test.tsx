import React from "react";
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import { AppShell } from "../w/[workspaceId]/apps/[appId]/layout";
import { AuthProvider } from "../auth-provider";
import * as api from "@/lib/api";
import * as rootApi from "@/lib/api";

const mockPush = vi.fn();
const mockReplace = vi.fn();

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: mockPush, replace: mockReplace }),
  useParams: () => ({ workspaceId: "ws-1", appId: "app-1" }),
}));

describe("AppShell and auth restoration", () => {
  let consoleErrorSpy: ReturnType<typeof vi.spyOn>;

  beforeEach(() => {
    vi.clearAllMocks();
    rootApi.clearToken();
    consoleErrorSpy = vi.spyOn(console, "error").mockImplementation(() => {});
  });

  afterEach(() => {
    consoleErrorSpy.mockRestore();
  });

  it("shows Dashboard and partyTypes links with production registry (no dead links for unimplemented screens)", async () => {
    vi.spyOn(api, "getForms").mockResolvedValue({
      definitionVersion: 1,
      appName: "Tracker",
      timezone: "America/New_York",
      currency: "USD",
      partyTypes: [
        { id: "client", label: "Clients" },
        { id: "tenant", label: "Tenants" },
      ],
      recordTypes: [{ id: "unit", label: "Units" }],
      checklists: [{ id: "onboarding", label: "Onboarding" }],
      chargeSchedules: [{ id: "rent", label: "Monthly Rent" }],
    });
    vi.spyOn(api, "listApps").mockResolvedValue([
      {
        id: "app-1",
        workspaceId: "ws-1",
        name: "Tracker",
        templateKey: "client-document-tracker",
        currentVersion: 1,
      },
    ]);

    render(
      <AppShell>
        <div>Body</div>
      </AppShell>
    );

    await waitFor(() => {
      expect(screen.getByRole("navigation", { name: "App navigation" })).toBeInTheDocument();
    });

    expect(screen.getByRole("link", { name: "Dashboard" })).toHaveAttribute(
      "href",
      "/app/w/ws-1/apps/app-1"
    );
    expect(screen.getByRole("link", { name: "Clients" })).toHaveAttribute(
      "href",
      "/app/w/ws-1/apps/app-1/parties/client"
    );
    expect(screen.getByRole("link", { name: "Tenants" })).toHaveAttribute(
      "href",
      "/app/w/ws-1/apps/app-1/parties/tenant"
    );
    // Unimplemented screens (records) must not render links
    expect(screen.queryByRole("link", { name: "Units" })).not.toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Documents" })).toHaveAttribute(
      "href",
      "/app/w/ws-1/apps/app-1/documents"
    );
    expect(screen.getByRole("link", { name: "Charges" })).toHaveAttribute(
      "href",
      "/app/w/ws-1/apps/app-1/charges"
    );
    expect(screen.getByRole("link", { name: "Reminders" })).toHaveAttribute(
      "href",
      "/app/w/ws-1/apps/app-1/reminders"
    );
    expect(consoleErrorSpy).not.toHaveBeenCalled();
  });

  it("omits Charges and Documents nav items when chargeSchedules and checklists are empty", async () => {
    vi.spyOn(api, "getForms").mockResolvedValue({
      definitionVersion: 1,
      appName: "Tracker",
      timezone: "America/New_York",
      currency: "USD",
      partyTypes: [{ id: "client", label: "Clients" }],
      recordTypes: [],
      checklists: [],
      chargeSchedules: [],
    });
    vi.spyOn(api, "listApps").mockResolvedValue([]);

    render(
      <AppShell>
        <div>Body</div>
      </AppShell>
    );

    await waitFor(() => {
      expect(screen.getByRole("link", { name: "Clients" })).toBeInTheDocument();
    });
    expect(screen.queryByRole("link", { name: "Charges" })).not.toBeInTheDocument();
    expect(screen.queryByRole("link", { name: "Documents" })).not.toBeInTheDocument();
    expect(consoleErrorSpy).not.toHaveBeenCalled();
  });

  it("renders dynamic party label (Clients) when people screen is enabled in registry", async () => {
    vi.spyOn(api, "getForms").mockResolvedValue({
      definitionVersion: 1,
      appName: "Tracker",
      timezone: "America/New_York",
      currency: "USD",
      partyTypes: [{ id: "client", label: "Clients" }],
      recordTypes: [],
      checklists: [],
      chargeSchedules: [],
    });
    vi.spyOn(api, "listApps").mockResolvedValue([]);

    render(
      <AppShell implementedScreens={new Set(["dashboard", "people"])}>
        <div>Body</div>
      </AppShell>
    );

    await waitFor(() => {
      expect(screen.getByRole("link", { name: "Clients" })).toHaveAttribute(
        "href",
        "/app/w/ws-1/apps/app-1/parties/client"
      );
    });
    expect(consoleErrorSpy).not.toHaveBeenCalled();
  });

  it("redirects to /login when session cannot be restored", async () => {
    vi.spyOn(rootApi, "refreshSession").mockRejectedValue(
      new Error("Refresh failed")
    );

    render(
      <AuthProvider>
        <div>Protected</div>
      </AuthProvider>
    );

    await waitFor(() => {
      expect(mockReplace).toHaveBeenCalledWith("/login");
    });
    expect(consoleErrorSpy).not.toHaveBeenCalled();
  });
});
