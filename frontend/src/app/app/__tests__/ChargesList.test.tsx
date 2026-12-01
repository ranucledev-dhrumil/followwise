import React from "react";
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, screen, waitFor, fireEvent } from "@testing-library/react";
import ChargesListPage from "../w/[workspaceId]/apps/[appId]/charges/page";
import * as api from "@/lib/api";
import { AppError } from "@/lib/api";

vi.mock("next/navigation", () => ({
  useParams: () => ({ workspaceId: "ws-1", appId: "app-1" }),
  useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
}));

describe("ChargesList", () => {
  let consoleErrorSpy: ReturnType<typeof vi.spyOn>;

  beforeEach(() => {
    vi.clearAllMocks();
    consoleErrorSpy = vi.spyOn(console, "error").mockImplementation(() => {});
  });

  afterEach(() => {
    consoleErrorSpy.mockRestore();
  });

  it("renders loading skeleton, empty state, and error state with retry", async () => {
    let resolveCharges!: (val: api.PageResponseCharge) => void;
    const listSpy = vi
      .spyOn(api, "listCharges")
      .mockReturnValueOnce(
        new Promise((res) => {
          resolveCharges = res;
        })
      )
      .mockRejectedValueOnce(
        new AppError(503, "The server is waking up. Please try again.")
      )
      .mockResolvedValueOnce({
        items: [],
        page: 0,
        size: 20,
        total: 0,
      });
    vi.spyOn(api, "getMe").mockResolvedValue({
      id: "u1",
      email: "staff@example.com",
      emailVerified: true,
      workspaces: [{ workspaceId: "ws-1", workspaceName: "Main", role: "STAFF" }],
    });

    const { unmount } = render(<ChargesListPage />);
    expect(screen.getByLabelText("Loading charges")).toBeInTheDocument();

    resolveCharges({ items: [], page: 0, size: 20, total: 0 });
    await waitFor(() => {
      expect(
        screen.getByText("No charges match the current filter.")
      ).toBeInTheDocument();
    });
    unmount();

    render(<ChargesListPage />);
    await waitFor(() => {
      expect(
        screen.getByText("The server is waking up. Please try again.")
      ).toBeInTheDocument();
    });
    fireEvent.click(screen.getByRole("button", { name: /Try again/i }));
    await waitFor(() => {
      expect(
        screen.getByText("No charges match the current filter.")
      ).toBeInTheDocument();
    });
    expect(listSpy).toHaveBeenCalledTimes(3);
    expect(consoleErrorSpy).not.toHaveBeenCalled();
  });

  it("filters by status, hides generate buttons for STAFF, and shows Dry Run & Generate for OWNER", async () => {
    const listSpy = vi.spyOn(api, "listCharges").mockResolvedValue({
      items: [
        {
          id: "c1",
          label: "November Rent",
          amountCents: 120000,
          outstandingCents: 120000,
          currency: "USD",
          dueDate: "2026-11-01",
          status: "OVERDUE",
        },
      ],
      page: 0,
      size: 20,
      total: 1,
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

    const { unmount } = render(<ChargesListPage />);
    await waitFor(() => {
      expect(screen.getAllByText("November Rent").length).toBeGreaterThanOrEqual(1);
    });
    expect(screen.getAllByText("$1,200.00").length).toBeGreaterThanOrEqual(1);
    expect(screen.getAllByText("Nov 1, 2026").length).toBeGreaterThanOrEqual(1);
    expect(
      screen.queryByRole("button", { name: /Generate charges/i })
    ).not.toBeInTheDocument();
    unmount();

    const genSpy = vi.spyOn(api, "generateCharges").mockResolvedValue({
      dryRun: true,
      created: 3,
      skippedExisting: 2,
      skippedInvalid: 0,
      skippedLocked: 0,
      failed: 0,
    });

    render(<ChargesListPage />);
    await waitFor(() => {
      expect(
        screen.getByRole("button", { name: /Preview generation \(Dry run\)/i })
      ).toBeInTheDocument();
    });

    fireEvent.click(
      screen.getByRole("button", { name: /Preview generation \(Dry run\)/i })
    );
    await waitFor(() => {
      expect(genSpy).toHaveBeenCalledWith("ws-1", "app-1", true);
      expect(screen.getByText(/Created: 3/i)).toBeInTheDocument();
      expect(screen.getByText(/Skipped existing: 2/i)).toBeInTheDocument();
    });

    fireEvent.change(screen.getByLabelText("Status filter"), {
      target: { value: "overdue" },
    });
    await waitFor(() => {
      expect(listSpy).toHaveBeenCalledWith("ws-1", "app-1", {
        status: "overdue",
        page: 0,
        size: 20,
      });
    });
    expect(consoleErrorSpy).not.toHaveBeenCalled();
  });
});
