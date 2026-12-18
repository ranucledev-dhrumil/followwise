import React from "react";
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, screen, waitFor, fireEvent } from "@testing-library/react";
import AppSettingsPage from "../w/[workspaceId]/apps/[appId]/settings/page";
import * as api from "@/lib/api";

vi.mock("next/navigation", () => ({
  useParams: () => ({ workspaceId: "ws-1", appId: "app-1" }),
  useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
}));

const BASE_DEFINITION: Record<string, unknown> = {
  schemaVersion: 1,
  name: "Client Tracker",
  currency: "USD",
  timezone: "America/New_York",
  ledgerMode: "charges",
  partyTypes: [
    {
      id: "client",
      label: "Clients",
      archived: false,
      fields: [{ id: "name", label: "Full Name", type: "text", required: true }],
    },
  ],
  documentChecklists: [
    {
      id: "onboarding",
      label: "Onboarding",
      partyType: "client",
      archived: false,
      items: [{ id: "gov_id", label: "Government ID", required: true }],
    },
  ],
};

describe("AppSettingsPage", () => {
  let consoleErrorSpy: ReturnType<typeof vi.spyOn>;

  beforeEach(() => {
    vi.clearAllMocks();
    consoleErrorSpy = vi.spyOn(console, "error").mockImplementation(() => {});
  });

  afterEach(() => {
    consoleErrorSpy.mockRestore();
  });

  it("ownerCanChangeLedgerModeAndAddFieldViaSettings", async () => {
    vi.spyOn(api, "getApp").mockResolvedValue({
      id: "app-1",
      workspaceId: "ws-1",
      name: "Client Tracker",
      templateKey: "custom",
      currentVersion: 1,
      definition: BASE_DEFINITION as unknown as api.AppDetail["definition"],
    });
    vi.spyOn(api, "getMe").mockResolvedValue({
      id: "u1",
      email: "owner@example.com",
      emailVerified: true,
      workspaces: [{ workspaceId: "ws-1", workspaceName: "Main", role: "OWNER" }],
    });

    const updatedAfterLedger = {
      ...BASE_DEFINITION,
      ledgerMode: "hidden",
    };
    const updateSpy = vi
      .spyOn(api, "updateAppDefinition")
      .mockResolvedValueOnce({
        id: "app-1",
        workspaceId: "ws-1",
        name: "Client Tracker",
        templateKey: "custom",
        currentVersion: 2,
        definition: updatedAfterLedger as unknown as api.AppDetail["definition"],
      })
      .mockResolvedValueOnce({
        id: "app-1",
        workspaceId: "ws-1",
        name: "Client Tracker",
        templateKey: "custom",
        currentVersion: 3,
        definition: {
          ...updatedAfterLedger,
          partyTypes: [
            {
              id: "client",
              label: "Clients",
              archived: false,
              fields: [
                { id: "name", label: "Full Name", type: "text", required: true },
                {
                  id: "emergency_contact",
                  label: "Emergency Contact",
                  type: "phone",
                  required: true,
                },
              ],
            },
          ],
        } as unknown as api.AppDetail["definition"],
      });

    render(<AppSettingsPage />);

    await waitFor(() => {
      expect(screen.getByLabelText("Ledger mode")).toBeInTheDocument();
    });

    fireEvent.change(screen.getByLabelText("Ledger mode"), {
      target: { value: "hidden" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Save ledger mode" }));

    await waitFor(() => {
      expect(updateSpy).toHaveBeenNthCalledWith(
        1,
        "ws-1",
        "app-1",
        expect.objectContaining({
          expectedVersion: 1,
          definition: expect.objectContaining({ ledgerMode: "hidden" }),
        })
      );
    });
    expect(await screen.findByText(/Ledger mode updated \(version 2\)/i)).toBeInTheDocument();

    fireEvent.change(screen.getByLabelText("Field type"), {
      target: { value: "phone" },
    });
    fireEvent.change(screen.getByLabelText("Field label"), {
      target: { value: "Emergency Contact" },
    });
    fireEvent.click(screen.getByLabelText("Required field"));
    fireEvent.click(screen.getByRole("button", { name: "Add field" }));

    await waitFor(() => {
      expect(updateSpy).toHaveBeenNthCalledWith(
        2,
        "ws-1",
        "app-1",
        expect.objectContaining({
          expectedVersion: 2,
          definition: expect.objectContaining({
            partyTypes: [
              expect.objectContaining({
                id: "client",
                fields: expect.arrayContaining([
                  expect.objectContaining({
                    id: "emergency_contact",
                    label: "Emergency Contact",
                    type: "phone",
                    required: true,
                  }),
                ]),
              }),
            ],
          }),
        })
      );
    });
    expect(consoleErrorSpy).not.toHaveBeenCalled();
  });

  it("ownerCanRefineAppDefinitionWithAiAndApply", async () => {
    vi.spyOn(api, "getApp").mockResolvedValue({
      id: "app-1",
      workspaceId: "ws-1",
      name: "Client Tracker",
      templateKey: "custom",
      currentVersion: 1,
      definition: BASE_DEFINITION as unknown as api.AppDetail["definition"],
    });
    vi.spyOn(api, "getMe").mockResolvedValue({
      id: "u1",
      email: "owner@example.com",
      emailVerified: true,
      workspaces: [{ workspaceId: "ws-1", workspaceName: "Main", role: "OWNER" }],
    });

    const refinedDefinition: Record<string, unknown> = {
      ...BASE_DEFINITION,
      ledgerMode: "payroll",
    };
    const previewSpy = vi
      .spyOn(api, "previewAiInterview")
      .mockResolvedValue({
        followUpQuestions: [],
        definition: refinedDefinition,
        usedFallback: false,
        provider: "openai_compatible",
      });
    const updateSpy = vi
      .spyOn(api, "updateAppDefinition")
      .mockResolvedValue({
        id: "app-1",
        workspaceId: "ws-1",
        name: "Client Tracker",
        templateKey: "custom",
        currentVersion: 2,
        definition: refinedDefinition as unknown as api.AppDetail["definition"],
      });

    render(<AppSettingsPage />);

    await waitFor(() => {
      expect(screen.getByLabelText("Refinement instruction")).toBeInTheDocument();
    });

    fireEvent.change(screen.getByLabelText("Refinement instruction"), {
      target: { value: "Switch to payroll mode" },
    });
    fireEvent.click(
      screen.getByRole("button", { name: "Preview AI refinement" })
    );

    await waitFor(() => {
      expect(previewSpy).toHaveBeenCalledWith("ws-1", {
        businessDescription: "Switch to payroll mode",
        currentDefinition: BASE_DEFINITION,
      });
    });

    expect(
      await screen.findByText("Proposed App Definition Preview")
    ).toBeInTheDocument();

    fireEvent.click(
      screen.getByRole("button", { name: "Apply AI refinement" })
    );

    await waitFor(() => {
      expect(updateSpy).toHaveBeenCalledWith(
        "ws-1",
        "app-1",
        expect.objectContaining({
          expectedVersion: 1,
          definition: refinedDefinition,
        })
      );
    });
    expect(consoleErrorSpy).not.toHaveBeenCalled();
  });

  it("staffSeesReadOnlySettingsWithoutSaveControls", async () => {
    vi.spyOn(api, "getApp").mockResolvedValue({
      id: "app-1",
      workspaceId: "ws-1",
      name: "Client Tracker",
      templateKey: "custom",
      currentVersion: 1,
      definition: BASE_DEFINITION as unknown as api.AppDetail["definition"],
    });
    vi.spyOn(api, "getMe").mockResolvedValue({
      id: "u2",
      email: "staff@example.com",
      emailVerified: true,
      workspaces: [{ workspaceId: "ws-1", workspaceName: "Main", role: "STAFF" }],
    });

    render(<AppSettingsPage />);

    await waitFor(() => {
      expect(
        screen.getByText(/Only workspace owners can edit app settings/i)
      ).toBeInTheDocument();
    });

    expect(screen.getByText("Configuration Summary")).toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: /save ledger mode/i })
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: /add field/i })
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: /apply ai refinement/i })
    ).not.toBeInTheDocument();
    expect(consoleErrorSpy).not.toHaveBeenCalled();
  });

  it("handlesStaleVersionAndStubProviderNotice", async () => {
    vi.spyOn(api, "getApp").mockResolvedValue({
      id: "app-1",
      workspaceId: "ws-1",
      name: "Client Tracker",
      templateKey: "custom",
      currentVersion: 1,
      definition: BASE_DEFINITION as unknown as api.AppDetail["definition"],
    });
    vi.spyOn(api, "getMe").mockResolvedValue({
      id: "u1",
      email: "owner@example.com",
      emailVerified: true,
      workspaces: [{ workspaceId: "ws-1", workspaceName: "Main", role: "OWNER" }],
    });
    vi.spyOn(api, "updateAppDefinition").mockRejectedValueOnce(
      new api.AppError(409, "Version conflict", { type: "stale_version" })
    );
    vi.spyOn(api, "previewAiInterview").mockResolvedValueOnce({
      followUpQuestions: [],
      definition: BASE_DEFINITION,
      usedFallback: true,
      provider: "stub",
    });

    render(<AppSettingsPage />);

    await waitFor(() => {
      expect(screen.getByLabelText("Ledger mode")).toBeInTheDocument();
    });

    fireEvent.click(screen.getByRole("button", { name: "Save ledger mode" }));
    expect(
      await screen.findByText(/This app was updated elsewhere/i)
    ).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Refresh app" })
    ).toBeInTheDocument();

    fireEvent.change(screen.getByLabelText("Refinement instruction"), {
      target: { value: "Add a field" },
    });
    fireEvent.click(
      screen.getByRole("button", { name: "Preview AI refinement" })
    );
    expect(
      await screen.findByText(/AI provider is currently in stub mode/i)
    ).toBeInTheDocument();
    expect(consoleErrorSpy).not.toHaveBeenCalled();
  });

  it("ownerCanUpdateAppIconViaSettings", async () => {
    vi.spyOn(api, "getApp").mockResolvedValue({
      id: "app-1",
      workspaceId: "ws-1",
      name: "Client Tracker",
      templateKey: "custom",
      appIcon: "folder",
      currentVersion: 1,
      definition: BASE_DEFINITION as unknown as api.AppDetail["definition"],
    });
    vi.spyOn(api, "getMe").mockResolvedValue({
      id: "u1",
      email: "owner@example.com",
      emailVerified: true,
      workspaces: [{ workspaceId: "ws-1", workspaceName: "Main", role: "OWNER" }],
    });
    const updateSpy = vi
      .spyOn(api, "updateAppDefinition")
      .mockResolvedValue({
        id: "app-1",
        workspaceId: "ws-1",
        name: "Client Tracker",
        templateKey: "custom",
        appIcon: "wallet",
        currentVersion: 2,
        definition: {
          ...BASE_DEFINITION,
          icon: "wallet",
        } as unknown as api.AppDetail["definition"],
      });

    render(<AppSettingsPage />);

    await waitFor(() => {
      expect(screen.getByRole("group", { name: "App icon" })).toBeInTheDocument();
    });

    fireEvent.click(screen.getByRole("button", { name: "Billing" }));
    fireEvent.click(screen.getByRole("button", { name: "Save app icon" }));

    await waitFor(() => {
      expect(updateSpy).toHaveBeenCalledWith(
        "ws-1",
        "app-1",
        expect.objectContaining({
          expectedVersion: 1,
          definition: expect.objectContaining({
            icon: "wallet",
          }),
        })
      );
    });
    expect(
      await screen.findByText(/App icon updated \(version 2\)\./i)
    ).toBeInTheDocument();
    expect(consoleErrorSpy).not.toHaveBeenCalled();
  });
});
