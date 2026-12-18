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

describe("AiInterview wizard", () => {
  let consoleErrorSpy: ReturnType<typeof vi.spyOn>;

  beforeEach(() => {
    vi.clearAllMocks();
    consoleErrorSpy = vi.spyOn(console, "error").mockImplementation(() => {});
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
  });

  afterEach(() => {
    consoleErrorSpy.mockRestore();
  });

  it("aiInterviewGeneratesPreviewRefinesAndCreatesCustomApp", async () => {
    const initialDef = {
      schemaVersion: 1,
      template: "tutor-class-manager",
      name: "Studio Tracker",
      currency: "USD",
      timezone: "America/New_York",
      partyTypes: [{ id: "student", label: "Student" }],
      recordTypes: [{ id: "class_group", label: "Class Group" }],
      chargeSchedules: [{ id: "monthly_tuition", label: "Monthly Tuition" }],
      documentChecklists: [
        { id: "enrollment_docs", label: "Enrollment Documents" },
      ],
      reminderRules: [
        { id: "tuition_due", label: "Tuition Reminder (Due Day)" },
      ],
      widgets: [{ id: "sum_expected", type: "sum_expected_period" }],
    };

    const refinedDef = {
      ...initialDef,
      name: "Harmony Piano Studio",
    };

    const previewSpy = vi
      .spyOn(api, "previewAiInterview")
      .mockResolvedValueOnce({
        followUpQuestions: ["Do you charge monthly or per term?"],
        definition: initialDef,
        usedFallback: false,
        provider: "openai_compatible",
      })
      .mockResolvedValueOnce({
        followUpQuestions: [],
        definition: refinedDef,
        usedFallback: false,
        provider: "openai_compatible",
      });

    const createCustomSpy = vi
      .spyOn(api, "createCustomApp")
      .mockResolvedValueOnce({
        id: "app-ai-1",
        workspaceId: "ws-1",
        name: "Harmony Piano Studio",
        templateKey: "tutor-class-manager",
        currentVersion: 1,
        createdAt: "2026-12-17T00:00:00Z",
        updatedAt: "2026-12-17T00:00:00Z",
        definition: refinedDef as unknown as api.AppDetail["definition"],
      });

    render(<NewAppPage />);

    await waitFor(() => {
      expect(
        screen.getByRole("button", { name: "Describe your business (AI)" })
      ).toBeInTheDocument();
    });

    fireEvent.click(
      screen.getByRole("button", { name: "Describe your business (AI)" })
    );

    fireEvent.change(screen.getByLabelText("Describe your business"), {
      target: { value: "I run a piano tutoring studio" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Generate preview" }));

    await waitFor(() => {
      expect(screen.getByText("Proposed app structure")).toBeInTheDocument();
    });
    expect(screen.getByText("Student")).toBeInTheDocument();
    expect(screen.getByText("Monthly Tuition")).toBeInTheDocument();
    expect(previewSpy).toHaveBeenNthCalledWith(1, "ws-1", {
      businessDescription: "I run a piano tutoring studio",
    });

    fireEvent.change(
      screen.getByLabelText("Do you charge monthly or per term?"),
      { target: { value: "Monthly" } }
    );
    fireEvent.click(screen.getByRole("button", { name: "Refine preview" }));

    await waitFor(() => {
      expect(screen.getByLabelText("App name")).toHaveValue(
        "Harmony Piano Studio"
      );
    });
    expect(previewSpy).toHaveBeenNthCalledWith(2, "ws-1", {
      businessDescription: "I run a piano tutoring studio",
      answers: ["Monthly"],
      currentDefinition: initialDef,
    });

    fireEvent.click(
      screen.getByRole("button", { name: "Create app from preview" })
    );

    await waitFor(() => {
      expect(createCustomSpy).toHaveBeenCalledWith("ws-1", {
        name: "Harmony Piano Studio",
        timezone: "America/New_York",
        definition: refinedDef,
      });
      expect(mockPush).toHaveBeenCalledWith("/app/w/ws-1/apps/app-ai-1");
    });
    expect(consoleErrorSpy).not.toHaveBeenCalled();
  });

  it("aiInterviewHandlesUnavailableAndLimitExceeded", async () => {
    vi.spyOn(api, "previewAiInterview")
      .mockRejectedValueOnce(
        new api.AppError(
          503,
          "AI interview service is temporarily unavailable."
        )
      )
      .mockResolvedValueOnce({
        followUpQuestions: [],
        definition: {
          schemaVersion: 1,
          template: "rental-property-manager",
          name: "Rental Starter",
          partyTypes: [{ id: "tenant", label: "Tenant" }],
        },
        usedFallback: true,
        provider: "openai_compatible",
      });

    vi.spyOn(api, "createCustomApp").mockRejectedValueOnce(
      new api.AppError(
        409,
        "You have reached the maximum number of apps for this workspace.",
        { type: "limit_exceeded" }
      )
    );

    render(<NewAppPage />);

    await waitFor(() => {
      expect(
        screen.getByRole("button", { name: "Describe your business (AI)" })
      ).toBeInTheDocument();
    });

    fireEvent.click(
      screen.getByRole("button", { name: "Describe your business (AI)" })
    );
    fireEvent.change(screen.getByLabelText("Describe your business"), {
      target: { value: "Rental units" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Generate preview" }));

    await waitFor(() => {
      expect(
        screen.getByText("AI interview service is temporarily unavailable.")
      ).toBeInTheDocument();
    });

    fireEvent.click(screen.getByRole("button", { name: "Generate preview" }));

    await waitFor(() => {
      expect(
        screen.getByText(
          "We matched your business to a starter template because the AI output needed adjustments."
        )
      ).toBeInTheDocument();
    });

    fireEvent.click(
      screen.getByRole("button", { name: "Create app from preview" })
    );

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

  it("aiInterviewShowsUnavailableMessageWhenProviderIsStub", async () => {
    vi.spyOn(api, "previewAiInterview").mockResolvedValueOnce({
      followUpQuestions: ["Should not be shown"],
      definition: { schemaVersion: 1, name: "Fallback", partyTypes: [] },
      usedFallback: false,
      provider: "stub",
    });

    render(<NewAppPage />);

    await waitFor(() => {
      expect(
        screen.getByRole("button", { name: "Describe your business (AI)" })
      ).toBeInTheDocument();
    });

    fireEvent.click(
      screen.getByRole("button", { name: "Describe your business (AI)" })
    );
    fireEvent.change(screen.getByLabelText("Describe your business"), {
      target: { value: "Piano lessons" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Generate preview" }));

    await waitFor(() => {
      expect(
        screen.getByText(
          "No AI provider is configured right now. We will be back with this feature later — please choose one of the starter templates in the meantime."
        )
      ).toBeInTheDocument();
    });
    expect(screen.queryByText("Proposed app structure")).not.toBeInTheDocument();
    expect(consoleErrorSpy).not.toHaveBeenCalled();
  });
});
