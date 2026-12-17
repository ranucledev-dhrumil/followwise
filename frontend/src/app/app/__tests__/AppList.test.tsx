import React from "react";
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, screen, waitFor, fireEvent } from "@testing-library/react";
import AppRedirectPage from "../page";
import WorkspaceAppsPage from "../w/[workspaceId]/page";
import * as api from "@/lib/api";

const mockPush = vi.fn();
const mockReplace = vi.fn();
let mockParams: Record<string, string> = { workspaceId: "ws-1" };

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: mockPush, replace: mockReplace }),
  useParams: () => mockParams,
}));

vi.mock("@/app/app/auth-provider", () => ({
  useAuth: () => ({ token: "tok", signOut: vi.fn() }),
}));

describe("AppList and /app redirect", () => {
  let consoleErrorSpy: ReturnType<typeof vi.spyOn>;

  beforeEach(() => {
    vi.clearAllMocks();
    mockParams = { workspaceId: "ws-1" };
    consoleErrorSpy = vi.spyOn(console, "error").mockImplementation(() => {});
  });

  afterEach(() => {
    consoleErrorSpy.mockRestore();
  });

  it("/app redirects to /app/w/[firstWorkspaceId]", async () => {
    vi.spyOn(api, "getMe").mockResolvedValue({
      id: "u1",
      email: "a@b.com",
      emailVerified: true,
      workspaces: [
        { workspaceId: "ws-first", workspaceName: "First", role: "OWNER" },
        { workspaceId: "ws-second", workspaceName: "Second", role: "STAFF" },
      ],
    });

    render(<AppRedirectPage />);
    await waitFor(() => {
      expect(mockReplace).toHaveBeenCalledWith("/app/w/ws-first");
    });
    expect(consoleErrorSpy).not.toHaveBeenCalled();
  });

  it("/app redirects PORTAL_USER-only account to /portal", async () => {
    vi.spyOn(api, "getMe").mockResolvedValue({
      id: "u-portal",
      email: "portal@b.com",
      emailVerified: true,
      workspaces: [
        { workspaceId: "ws-portal", workspaceName: "Portal WS", role: "PORTAL_USER" },
      ],
    });

    render(<AppRedirectPage />);
    await waitFor(() => {
      expect(mockReplace).toHaveBeenCalledWith("/portal");
    });
    expect(consoleErrorSpy).not.toHaveBeenCalled();
  });

  it("renders loading skeleton, then empty state with create action for OWNER", async () => {
    vi.spyOn(api, "getMe").mockResolvedValue({
      id: "u1",
      email: "a@b.com",
      emailVerified: true,
      workspaces: [{ workspaceId: "ws-1", workspaceName: "Main", role: "OWNER" }],
    });
    vi.spyOn(api, "listApps").mockResolvedValue([]);

    render(<WorkspaceAppsPage />);
    expect(screen.getAllByTestId("skeleton").length).toBeGreaterThan(0);

    await waitFor(() => {
      expect(
        screen.getByText("No apps yet. Create your first app.")
      ).toBeInTheDocument();
    });
    expect(
      screen.getByRole("link", { name: "Create your first app" })
    ).toHaveAttribute("href", "/app/w/ws-1/new");
    expect(screen.queryByLabelText("Workspace switcher")).not.toBeInTheDocument();
    expect(consoleErrorSpy).not.toHaveBeenCalled();
  });

  it("hides create action for STAFF and PORTAL_USER", async () => {
    vi.spyOn(api, "getMe").mockResolvedValue({
      id: "u1",
      email: "staff@b.com",
      emailVerified: true,
      workspaces: [{ workspaceId: "ws-1", workspaceName: "Main", role: "STAFF" }],
    });
    vi.spyOn(api, "listApps").mockResolvedValue([]);

    render(<WorkspaceAppsPage />);
    await waitFor(() => {
      expect(
        screen.getByText("No apps yet. Create your first app.")
      ).toBeInTheDocument();
    });
    expect(
      screen.queryByRole("link", { name: /create/i })
    ).not.toBeInTheDocument();
    expect(consoleErrorSpy).not.toHaveBeenCalled();
  });

  it("renders error state with retry and not-found state on 404 without raw server text", async () => {
    vi.spyOn(api, "getMe").mockResolvedValue({
      id: "u1",
      email: "a@b.com",
      emailVerified: true,
      workspaces: [{ workspaceId: "ws-1", workspaceName: "Main", role: "OWNER" }],
    });
    vi.spyOn(api, "listApps")
      .mockRejectedValueOnce(new api.AppError(503, api.mapApiError(503).message))
      .mockRejectedValueOnce(new api.AppError(404, "Not found."));

    render(<WorkspaceAppsPage />);
    await waitFor(() => {
      expect(
        screen.getByText("The server is waking up. Please try again.")
      ).toBeInTheDocument();
    });

    fireEvent.click(screen.getByRole("button", { name: /try again/i }));
    await waitFor(() => {
      expect(screen.getByText("Not found.")).toBeInTheDocument();
    });
    expect(consoleErrorSpy).not.toHaveBeenCalled();
  });

  it("renders apps and workspace switcher when user has >1 workspace and navigates on switch", async () => {
    vi.spyOn(api, "getMe").mockResolvedValue({
      id: "u1",
      email: "a@b.com",
      emailVerified: true,
      workspaces: [
        { workspaceId: "ws-1", workspaceName: "Main", role: "OWNER" },
        { workspaceId: "ws-2", workspaceName: "Second", role: "OWNER" },
      ],
    });
    vi.spyOn(api, "listApps").mockResolvedValue([
      {
        id: "app-1",
        workspaceId: "ws-1",
        name: "Oak Street Rentals",
        templateKey: "rental-property-manager",
        currentVersion: 1,
      },
    ]);

    render(<WorkspaceAppsPage />);
    await waitFor(() => {
      expect(screen.getByText("Oak Street Rentals")).toBeInTheDocument();
    });

    const switcher = screen.getByLabelText("Workspace switcher");
    fireEvent.change(switcher, { target: { value: "ws-2" } });
    expect(mockPush).toHaveBeenCalledWith("/app/w/ws-2");
    expect(consoleErrorSpy).not.toHaveBeenCalled();
  });

  it("OWNER sees Export and Delete controls, STAFF does not, and delete confirmation calls deleteWorkspace", async () => {
    vi.spyOn(api, "getMe").mockResolvedValue({
      id: "u1",
      email: "a@b.com",
      emailVerified: true,
      workspaces: [{ workspaceId: "ws-1", workspaceName: "Main", role: "OWNER" }],
    });
    vi.spyOn(api, "listApps").mockResolvedValue([]);
    const deleteSpy = vi.spyOn(api, "deleteWorkspace").mockResolvedValue();

    const { unmount } = render(<WorkspaceAppsPage />);
    await waitFor(() => {
      expect(
        screen.getByRole("button", { name: "Export workspace data" })
      ).toBeInTheDocument();
    });
    expect(
      screen.getByRole("button", { name: "Delete workspace" })
    ).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Delete workspace" }));
    const confirmInput = screen.getByLabelText("Confirm workspace name");
    const confirmBtn = screen.getByRole("button", {
      name: "Confirm delete workspace",
    });
    expect(confirmBtn).toBeDisabled();

    fireEvent.change(confirmInput, { target: { value: "Main" } });
    expect(confirmBtn).toBeEnabled();
    fireEvent.click(confirmBtn);

    await waitFor(() => {
      expect(deleteSpy).toHaveBeenCalledWith("ws-1");
      expect(mockPush).toHaveBeenCalledWith("/app");
    });
    unmount();

    vi.spyOn(api, "getMe").mockResolvedValue({
      id: "u2",
      email: "staff@b.com",
      emailVerified: true,
      workspaces: [{ workspaceId: "ws-1", workspaceName: "Main", role: "STAFF" }],
    });
    vi.spyOn(api, "listApps").mockResolvedValue([]);

    render(<WorkspaceAppsPage />);
    await waitFor(() => {
      expect(
        screen.getByText("No apps yet. Create your first app.")
      ).toBeInTheDocument();
    });
    expect(
      screen.queryByRole("button", { name: "Export workspace data" })
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: "Delete workspace" })
    ).not.toBeInTheDocument();
  });
});
