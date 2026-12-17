import React from "react";
import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, waitFor, fireEvent } from "@testing-library/react";
import PortalHomePage from "../../portal/page";
import * as api from "@/lib/api";

const mockPush = vi.fn();

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: mockPush, replace: vi.fn() }),
}));

describe("PortalHomePage", () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    mockPush.mockReset();
  });

  it("portalHomeListsLinkedPartiesAndSignOut", async () => {
    vi.spyOn(api, "listPortalParties").mockResolvedValue([
      {
        partyId: "p1",
        workspaceId: "w1",
        appId: "a1",
        appName: "Oak Street Rentals",
        partyType: "tenant",
        displayName: "Alice Tenant",
        currency: "USD",
      },
    ]);
    const logoutSpy = vi.spyOn(api, "logout").mockResolvedValue();

    render(<PortalHomePage />);

    await waitFor(() => {
      expect(screen.getByText("Alice Tenant")).toBeInTheDocument();
      expect(screen.getByText(/Oak Street Rentals/)).toBeInTheDocument();
    });

    expect(
      screen.getByRole("link", { name: /Alice Tenant/i })
    ).toHaveAttribute("href", "/portal/p1");

    fireEvent.click(screen.getByRole("button", { name: /sign out/i }));
    await waitFor(() => {
      expect(logoutSpy).toHaveBeenCalledTimes(1);
      expect(mockPush).toHaveBeenCalledWith("/login");
    });
  });
});
