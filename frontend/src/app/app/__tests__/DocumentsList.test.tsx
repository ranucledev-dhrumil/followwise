import React from "react";
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, screen, waitFor, fireEvent } from "@testing-library/react";
import DocumentsListPage from "../w/[workspaceId]/apps/[appId]/documents/page";
import * as api from "@/lib/api";
import { AppError } from "@/lib/api";

vi.mock("next/navigation", () => ({
  useParams: () => ({ workspaceId: "ws-1", appId: "app-1" }),
  useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
}));

describe("DocumentsList", () => {
  let consoleErrorSpy: ReturnType<typeof vi.spyOn>;

  beforeEach(() => {
    vi.clearAllMocks();
    consoleErrorSpy = vi.spyOn(console, "error").mockImplementation(() => {});
  });

  afterEach(() => {
    consoleErrorSpy.mockRestore();
  });

  it("renders loading skeleton, empty state, and error state with retry", async () => {
    let resolveDocs!: (val: api.PageResponseDocumentRequest) => void;
    const listSpy = vi
      .spyOn(api, "listDocumentRequests")
      .mockReturnValueOnce(
        new Promise((res) => {
          resolveDocs = res;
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

    const { unmount } = render(<DocumentsListPage />);
    expect(screen.getByLabelText("Loading documents")).toBeInTheDocument();

    resolveDocs({ items: [], page: 0, size: 20, total: 0 });
    await waitFor(() => {
      expect(
        screen.getByText("No document requests match the current filter.")
      ).toBeInTheDocument();
    });
    unmount();

    render(<DocumentsListPage />);
    await waitFor(() => {
      expect(
        screen.getByText("The server is waking up. Please try again.")
      ).toBeInTheDocument();
    });
    fireEvent.click(screen.getByRole("button", { name: /Try again/i }));
    await waitFor(() => {
      expect(
        screen.getByText("No document requests match the current filter.")
      ).toBeInTheDocument();
    });
    expect(listSpy).toHaveBeenCalledTimes(3);
    expect(consoleErrorSpy).not.toHaveBeenCalled();
  });

  it("renders overdue & status badges and re-fetches on status, overdue, and expiringWithinDays filters", async () => {
    const listSpy = vi.spyOn(api, "listDocumentRequests").mockResolvedValue({
      items: [
        {
          id: "dr1",
          partyId: "p1",
          checklistId: "onboarding",
          itemId: "id_card",
          label: "Government ID",
          required: true,
          status: "PENDING",
          version: 1,
          overdue: true,
          expired: false,
          dueDate: "2026-11-01",
        },
      ],
      page: 0,
      size: 20,
      total: 1,
    });

    render(<DocumentsListPage />);

    await waitFor(() => {
      expect(screen.getAllByText("Government ID").length).toBeGreaterThanOrEqual(1);
    });
    expect(screen.getAllByText("Pending").length).toBeGreaterThanOrEqual(1);
    expect(screen.getAllByText("Overdue").length).toBeGreaterThanOrEqual(1);
    expect(screen.getAllByText("Nov 1, 2026").length).toBeGreaterThanOrEqual(1);

    fireEvent.change(screen.getByLabelText("Status filter"), {
      target: { value: "PENDING" },
    });
    await waitFor(() => {
      expect(listSpy).toHaveBeenCalledWith("ws-1", "app-1", {
        status: "PENDING",
        overdue: undefined,
        expiringWithinDays: undefined,
        page: 0,
        size: 20,
      });
    });

    fireEvent.click(screen.getByLabelText("Overdue only"));
    await waitFor(() => {
      expect(listSpy).toHaveBeenCalledWith("ws-1", "app-1", {
        status: "PENDING",
        overdue: true,
        expiringWithinDays: undefined,
        page: 0,
        size: 20,
      });
    });

    fireEvent.change(screen.getByLabelText("Expiring filter"), {
      target: { value: "30" },
    });
    await waitFor(() => {
      expect(listSpy).toHaveBeenCalledWith("ws-1", "app-1", {
        status: "PENDING",
        overdue: true,
        expiringWithinDays: 30,
        page: 0,
        size: 20,
      });
    });
    expect(consoleErrorSpy).not.toHaveBeenCalled();
  });
});
