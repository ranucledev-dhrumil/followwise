import React from "react";
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, screen, waitFor, fireEvent } from "@testing-library/react";
import WorkspaceAppsPage from "../w/[workspaceId]/page";
import NewAppPage from "../w/[workspaceId]/new/page";
import { WorkspaceBillingCard } from "@/components/shared/WorkspaceBillingCard";
import * as api from "@/lib/api";
import * as tz from "@/lib/timezone";

const mockPush = vi.fn();
vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: mockPush }),
  useParams: () => ({ workspaceId: "ws-1" }),
}));

vi.mock("@/app/app/auth-provider", () => ({
  useAuth: () => ({ signOut: vi.fn() }),
}));

describe("WorkspaceBilling", () => {
  let consoleErrorSpy: ReturnType<typeof vi.spyOn>;

  beforeEach(() => {
    vi.clearAllMocks();
    consoleErrorSpy = vi.spyOn(console, "error").mockImplementation(() => {});
  });

  afterEach(() => {
    consoleErrorSpy.mockRestore();
  });

  it("ownerSeesPlanUsageAndStartsUpgradeCheckout", async () => {
    vi.spyOn(api, "getBilling").mockResolvedValue({
      planTier: "FREE",
      billingStatus: "NONE",
      provider: "stub",
      maxActiveApps: 5,
      activeAppsCount: 3,
      portalAvailable: false,
    });
    const checkoutSpy = vi
      .spyOn(api, "createBillingCheckout")
      .mockResolvedValue({ url: "https://checkout.example/pro-session" });
    const onNavigate = vi.fn();

    render(<WorkspaceBillingCard workspaceId="ws-1" onNavigate={onNavigate} />);

    await waitFor(() => {
      expect(screen.getByText("Plan & Billing")).toBeInTheDocument();
    });
    expect(screen.getByText("Free")).toBeInTheDocument();
    expect(screen.getByText(/Apps used: 3 \/ 5/)).toBeInTheDocument();

    const upgradeBtn = screen.getByRole("button", { name: "Upgrade to Pro" });
    fireEvent.click(upgradeBtn);

    await waitFor(() => {
      expect(checkoutSpy).toHaveBeenCalledWith("ws-1");
      expect(onNavigate).toHaveBeenCalledWith(
        "https://checkout.example/pro-session"
      );
    });
    expect(consoleErrorSpy).not.toHaveBeenCalled();
  });

  it("staffDoesNotSeeBillingCard", async () => {
    vi.spyOn(api, "getMe").mockResolvedValue({
      id: "u1",
      email: "staff@example.com",
      emailVerified: true,
      workspaces: [{ workspaceId: "ws-1", workspaceName: "Main", role: "STAFF" }],
    });
    vi.spyOn(api, "listApps").mockResolvedValue([]);
    const billingSpy = vi.spyOn(api, "getBilling");

    render(<WorkspaceAppsPage />);

    await waitFor(() => {
      expect(screen.getByText("Main")).toBeInTheDocument();
    });
    expect(screen.queryByText("Plan & Billing")).not.toBeInTheDocument();
    expect(billingSpy).not.toHaveBeenCalled();
    expect(consoleErrorSpy).not.toHaveBeenCalled();
  });

  it("appLimitExceededShowsUpgradeLink", async () => {
    vi.spyOn(tz, "getSupportedTimeZones").mockReturnValue([
      "America/New_York",
      "UTC",
    ]);
    vi.spyOn(tz, "getBrowserTimeZone").mockReturnValue("America/New_York");
    vi.spyOn(api, "getMe").mockResolvedValue({
      id: "u1",
      email: "owner@example.com",
      emailVerified: true,
      workspaces: [{ workspaceId: "ws-1", workspaceName: "Main", role: "OWNER" }],
    });
    vi.spyOn(api, "listTemplates").mockResolvedValue([
      { key: "rental-property-manager", name: "Rental Property Manager" },
    ]);
    vi.spyOn(api, "createApp").mockRejectedValue(
      new api.AppError(
        409,
        "You have reached the maximum number of apps for this workspace.",
        { type: "limit_exceeded" }
      )
    );

    render(<NewAppPage />);

    await waitFor(() => {
      expect(screen.getByLabelText("App name")).toBeInTheDocument();
    });

    fireEvent.change(screen.getByLabelText("App name"), {
      target: { value: "App 6" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Create app" }));

    await waitFor(() => {
      expect(
        screen.getByText(
          "You have reached the maximum number of apps for this workspace."
        )
      ).toBeInTheDocument();
    });

    const upgradeLink = screen.getByRole("link", {
      name: "Upgrade to Pro on workspace billing",
    });
    expect(upgradeLink).toHaveAttribute("href", "/app/w/ws-1");
    expect(consoleErrorSpy).not.toHaveBeenCalled();
  });
});
