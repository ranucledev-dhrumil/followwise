import React from "react";
import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, waitFor, fireEvent } from "@testing-library/react";
import { PartyPortalSection } from "@/components/shared/PartyPortalSection";
import * as api from "@/lib/api";

describe("PartyPortalSection", () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it("ownerCanInviteAndRevokePortalAccessForParty", async () => {
    const getStatusSpy = vi
      .spyOn(api, "getPartyPortalStatus")
      .mockResolvedValueOnce({
        linked: false,
        pendingInvite: false,
        invitedEmailMasked: undefined,
      })
      .mockResolvedValueOnce({
        linked: false,
        pendingInvite: true,
        invitedEmailMasked: "a***@example.com",
      })
      .mockResolvedValueOnce({
        linked: false,
        pendingInvite: false,
        invitedEmailMasked: undefined,
      });

    const inviteSpy = vi.spyOn(api, "invitePartyToPortal").mockResolvedValue({
      inviteId: "inv-1",
      emailMasked: "a***@example.com",
      expiresAt: "2026-12-24T00:00:00Z",
    });

    const revokeSpy = vi.spyOn(api, "revokePartyPortalAccess").mockResolvedValue();

    const { unmount } = render(
      <PartyPortalSection
        workspaceId="w1"
        appId="a1"
        partyId="p1"
        workspaceRole="OWNER"
      />
    );

    await waitFor(() => {
      expect(screen.getByText("Not invited")).toBeInTheDocument();
    });

    fireEvent.click(screen.getByRole("button", { name: /send portal invite/i }));

    await waitFor(() => {
      expect(inviteSpy).toHaveBeenCalledWith("w1", "a1", "p1", undefined);
      expect(screen.getByText("Pending invite")).toBeInTheDocument();
    });

    fireEvent.click(screen.getByRole("button", { name: /revoke portal access/i }));
    fireEvent.click(screen.getByRole("button", { name: /confirm revoke/i }));

    await waitFor(() => {
      expect(revokeSpy).toHaveBeenCalledWith("w1", "a1", "p1");
      expect(getStatusSpy).toHaveBeenCalledTimes(3);
      expect(screen.getByText("Not invited")).toBeInTheDocument();
    });
    unmount();

    // STAFF sees read-only status with no invite/revoke buttons
    vi.spyOn(api, "getPartyPortalStatus").mockResolvedValueOnce({
      linked: true,
      pendingInvite: false,
      invitedEmailMasked: undefined,
    });
    render(
      <PartyPortalSection
        workspaceId="w1"
        appId="a1"
        partyId="p1"
        workspaceRole="STAFF"
      />
    );
    await waitFor(() => {
      expect(screen.getByText("Linked")).toBeInTheDocument();
    });
    expect(
      screen.queryByRole("button", { name: /send portal invite/i })
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: /revoke portal access/i })
    ).not.toBeInTheDocument();
  });
});
