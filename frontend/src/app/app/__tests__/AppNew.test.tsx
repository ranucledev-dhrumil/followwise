import React from "react";
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, screen, waitFor, fireEvent } from "@testing-library/react";
import NewAppPage from "../w/[workspaceId]/new/page";
import * as api from "@/lib/api";
import * as tz from "@/lib/timezone";

const mockPush = vi.fn();
vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: mockPush }),
  useParams: () => ({ workspaceId: "ws-1" }),
}));

describe("AppNew template picker and create form", () => {
  let consoleErrorSpy: ReturnType<typeof vi.spyOn>;

  beforeEach(() => {
    vi.clearAllMocks();
    consoleErrorSpy = vi.spyOn(console, "error").mockImplementation(() => {});
    vi.spyOn(tz, "getSupportedTimeZones").mockReturnValue([
      "America/New_York",
      "UTC",
    ]);
    vi.spyOn(tz, "getBrowserTimeZone").mockReturnValue("America/New_York");
  });

  afterEach(() => {
    consoleErrorSpy.mockRestore();
  });

  it("shows templates with friendly descriptions and preselects browser timezone", async () => {
    vi.spyOn(api, "getMe").mockResolvedValue({
      id: "u1",
      email: "a@b.com",
      emailVerified: true,
      workspaces: [{ workspaceId: "ws-1", workspaceName: "Main", role: "OWNER" }],
    });
    vi.spyOn(api, "listTemplates").mockResolvedValue([
      { key: "rental-property-manager", name: "Rental Property Manager" },
      { key: "client-document-tracker", name: "Client Document Tracker" },
    ]);

    render(<NewAppPage />);
    await waitFor(() => {
      expect(
        screen.getByText(
          "Rental Property Manager: track rent, late fees and tenants"
        )
      ).toBeInTheDocument();
    });
    expect(
      screen.getByText(
        "Client Document Tracker: collect and track documents from clients"
      )
    ).toBeInTheDocument();
    expect(screen.getByLabelText("Time zone")).toHaveValue("America/New_York");
    expect(consoleErrorSpy).not.toHaveBeenCalled();
  });

  it("shows no-access message when user role is not OWNER", async () => {
    vi.spyOn(api, "getMe").mockResolvedValue({
      id: "u1",
      email: "staff@b.com",
      emailVerified: true,
      workspaces: [{ workspaceId: "ws-1", workspaceName: "Main", role: "STAFF" }],
    });
    vi.spyOn(api, "listTemplates").mockResolvedValue([]);

    render(<NewAppPage />);
    await waitFor(() => {
      expect(
        screen.getByText("You don't have access to this resource.")
      ).toBeInTheDocument();
    });
    expect(consoleErrorSpy).not.toHaveBeenCalled();
  });

  it("enforces name limits (1, 100 valid; empty, 101, control chars, angle brackets invalid) and rejects unknown timezone", async () => {
    vi.spyOn(api, "getMe").mockResolvedValue({
      id: "u1",
      email: "a@b.com",
      emailVerified: true,
      workspaces: [{ workspaceId: "ws-1", workspaceName: "Main", role: "OWNER" }],
    });
    vi.spyOn(api, "listTemplates").mockResolvedValue([
      { key: "rental-property-manager", name: "Rental Property Manager" },
    ]);
    const createSpy = vi.spyOn(api, "createApp").mockResolvedValue({
      id: "app-new",
      workspaceId: "ws-1",
      name: "A",
      templateKey: "rental-property-manager",
      currentVersion: 1,
    });

    render(<NewAppPage />);
    await waitFor(() => {
      expect(screen.getByLabelText("App name")).toBeInTheDocument();
    });

    const input = screen.getByLabelText("App name");
    const submitBtn = screen.getByRole("button", { name: "Create app" });

    // Empty name
    fireEvent.click(submitBtn);
    expect(
      screen.getByText("App name must be between 1 and 100 characters.")
    ).toBeInTheDocument();

    // 101 chars
    fireEvent.change(input, { target: { value: "a".repeat(101) } });
    fireEvent.click(submitBtn);
    expect(
      screen.getByText("App name must be between 1 and 100 characters.")
    ).toBeInTheDocument();

    // Control char
    fireEvent.change(input, { target: { value: "Bad\u0007Name" } });
    fireEvent.click(submitBtn);
    expect(
      screen.getByText(
        "App name cannot contain control characters or angle brackets (< >)."
      )
    ).toBeInTheDocument();

    // Angle brackets
    fireEvent.change(input, { target: { value: "<script>" } });
    fireEvent.click(submitBtn);
    expect(
      screen.getByText(
        "App name cannot contain control characters or angle brackets (< >)."
      )
    ).toBeInTheDocument();

    // Unknown timezone
    vi.spyOn(tz, "isValidTimeZone").mockReturnValueOnce(false);
    fireEvent.change(input, { target: { value: "A" } });
    fireEvent.click(submitBtn);
    expect(
      screen.getByText("Please choose a valid time zone.")
    ).toBeInTheDocument();

    expect(createSpy).not.toHaveBeenCalled();

    // Valid 100-char name
    fireEvent.change(input, { target: { value: "x".repeat(100) } });
    fireEvent.click(submitBtn);
    await waitFor(() => {
      expect(createSpy).toHaveBeenCalledTimes(1);
    });
    expect(mockPush).toHaveBeenCalledWith("/app/w/ws-1/apps/app-new");
    expect(consoleErrorSpy).not.toHaveBeenCalled();
  });

  it("shows app-limit message on 409 limit_exceeded, disables submit while pending, and never retries", async () => {
    vi.spyOn(api, "getMe").mockResolvedValue({
      id: "u1",
      email: "a@b.com",
      emailVerified: true,
      workspaces: [{ workspaceId: "ws-1", workspaceName: "Main", role: "OWNER" }],
    });
    vi.spyOn(api, "listTemplates").mockResolvedValue([
      { key: "rental-property-manager", name: "Rental Property Manager" },
    ]);

    let rejectFn!: (err: unknown) => void;
    const createSpy = vi.spyOn(api, "createApp").mockImplementation(
      () =>
        new Promise((_, reject) => {
          rejectFn = reject;
        })
    );

    render(<NewAppPage />);
    await waitFor(() => {
      expect(screen.getByLabelText("App name")).toBeInTheDocument();
    });

    fireEvent.change(screen.getByLabelText("App name"), {
      target: { value: "My App" },
    });
    const submitBtn = screen.getByRole("button", { name: "Create app" });
    fireEvent.click(submitBtn);

    expect(submitBtn).toBeDisabled();
    expect(createSpy).toHaveBeenCalledTimes(1);

    rejectFn(
      new api.AppError(
        409,
        "You have reached the maximum number of apps for this workspace.",
        { type: "limit_exceeded" }
      )
    );

    await waitFor(() => {
      expect(
        screen.getByText(
          "You have reached the maximum number of apps for this workspace."
        )
      ).toBeInTheDocument();
    });
    expect(createSpy).toHaveBeenCalledTimes(1);
    expect(consoleErrorSpy).not.toHaveBeenCalled();
  });

  it("rendersTutorClassManagerDescriptionInTemplatePicker", async () => {
    vi.spyOn(api, "getMe").mockResolvedValue({
      id: "u1",
      email: "a@b.com",
      emailVerified: true,
      workspaces: [{ workspaceId: "ws-1", workspaceName: "Main", role: "OWNER" }],
    });
    vi.spyOn(api, "listTemplates").mockResolvedValue([
      { key: "client-document-tracker", name: "Client Document Tracker" },
      { key: "rental-property-manager", name: "Rental Property Manager" },
      { key: "tutor-class-manager", name: "Tutor / Class Manager" },
    ]);

    render(<NewAppPage />);
    await waitFor(() => {
      expect(
        screen.getByText(
          "Tutor / Class Manager: track students, class groups, monthly tuition, and enrollment documents"
        )
      ).toBeInTheDocument();
    });
    expect(consoleErrorSpy).not.toHaveBeenCalled();
  });

  it("newAppIconPickerSendsSelectedIconOnCreate", async () => {
    vi.spyOn(api, "getMe").mockResolvedValue({
      id: "u1",
      email: "a@b.com",
      emailVerified: true,
      workspaces: [{ workspaceId: "ws-1", workspaceName: "Main", role: "OWNER" }],
    });
    vi.spyOn(api, "listTemplates").mockResolvedValue([
      { key: "rental-property-manager", name: "Rental Property Manager" },
    ]);
    const createSpy = vi.spyOn(api, "createApp").mockResolvedValue({
      id: "app-wallet",
      workspaceId: "ws-1",
      name: "Wallet Rentals",
      templateKey: "rental-property-manager",
      appIcon: "wallet",
      currentVersion: 1,
    });

    render(<NewAppPage />);
    await waitFor(() => {
      expect(screen.getByLabelText("App name")).toBeInTheDocument();
    });

    fireEvent.change(screen.getByLabelText("App name"), {
      target: { value: "Wallet Rentals" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Billing" }));
    fireEvent.click(screen.getByRole("button", { name: "Create app" }));

    await waitFor(() => {
      expect(createSpy).toHaveBeenCalledWith("ws-1", {
        templateKey: "rental-property-manager",
        name: "Wallet Rentals",
        timezone: "America/New_York",
        icon: "wallet",
      });
    });
    expect(consoleErrorSpy).not.toHaveBeenCalled();
  });
});
