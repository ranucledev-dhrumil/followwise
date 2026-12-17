import React from "react";
import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, waitFor, fireEvent } from "@testing-library/react";
import PortalAcceptPage from "../../portal/accept/page";
import * as api from "@/lib/api";

const mockPush = vi.fn();
let mockToken = "invite-tok-123";

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: mockPush, replace: vi.fn() }),
  useSearchParams: () => new URLSearchParams(mockToken ? `token=${mockToken}` : ""),
}));

describe("PortalAcceptPage", () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    mockPush.mockReset();
    mockToken = "invite-tok-123";
  });

  it("portalAcceptRequiresTermsForNewUserAndRedirects", async () => {
    vi.spyOn(api, "inspectPortalInvite").mockResolvedValue({
      partyDisplayName: "Alice Tenant",
      appName: "Oak Street Rentals",
      emailMasked: "a***@example.com",
      existingAccount: false,
    });
    const acceptSpy = vi.spyOn(api, "acceptPortalInvite").mockResolvedValue({
      accessToken: "new-jwt",
      userId: "u1",
      email: "alice@example.com",
    });
    const setTokenSpy = vi.spyOn(api, "setToken");

    render(<PortalAcceptPage />);

    await waitFor(() => {
      expect(screen.getByText(/Oak Street Rentals/)).toBeInTheDocument();
      expect(screen.getByText(/Alice Tenant/)).toBeInTheDocument();
    });

    fireEvent.change(screen.getByLabelText(/create password/i), {
      target: { value: "Str0ngPass!123" },
    });
    fireEvent.click(screen.getByRole("button", { name: /continue to portal/i }));

    expect(
      await screen.findByText(/Please accept the Terms of Service and Privacy Policy/i)
    ).toBeInTheDocument();
    expect(acceptSpy).not.toHaveBeenCalled();

    fireEvent.click(screen.getByRole("checkbox", { name: /terms of service/i }));
    fireEvent.click(screen.getByRole("button", { name: /continue to portal/i }));

    await waitFor(() => {
      expect(acceptSpy).toHaveBeenCalledWith({
        token: "invite-tok-123",
        password: "Str0ngPass!123",
        termsAccepted: true,
      });
      expect(setTokenSpy).toHaveBeenCalledWith("new-jwt");
      expect(mockPush).toHaveBeenCalledWith("/portal");
    });
  });
});
