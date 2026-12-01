import React from "react";
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, screen, waitFor, fireEvent } from "@testing-library/react";
import PeopleListPage from "../w/[workspaceId]/apps/[appId]/parties/[partyType]/page";
import * as api from "@/lib/api";
import { AppError } from "@/lib/api";

let mockPartyType = "tenant";

vi.mock("next/navigation", () => ({
  useParams: () => ({
    workspaceId: "ws-1",
    appId: "app-1",
    partyType: mockPartyType,
  }),
  useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
}));

const sampleForms: api.FormsResponse = {
  definitionVersion: 1,
  appName: "Rentals",
  timezone: "America/New_York",
  currency: "USD",
  partyTypes: [
    {
      id: "tenant",
      label: "Tenants",
      displayNameField: "full_name",
      listColumns: ["full_name", "monthly_rent", "lease_end"],
      fields: [
        { id: "full_name", label: "Full name", type: "text", required: true },
        { id: "monthly_rent", label: "Monthly rent", type: "money", required: true },
        { id: "lease_end", label: "Lease end", type: "date", required: false },
      ],
    },
  ],
  recordTypes: [],
  checklists: [],
  chargeSchedules: [],
};

describe("PeopleList", () => {
  let consoleErrorSpy: ReturnType<typeof vi.spyOn>;

  beforeEach(() => {
    vi.clearAllMocks();
    mockPartyType = "tenant";
    consoleErrorSpy = vi.spyOn(console, "error").mockImplementation(() => {});
  });

  afterEach(() => {
    consoleErrorSpy.mockRestore();
  });

  it("renders loading skeleton then empty state with create action", async () => {
    let resolveForms!: (val: api.FormsResponse) => void;
    vi.spyOn(api, "getForms").mockReturnValue(
      new Promise((res) => {
        resolveForms = res;
      })
    );
    vi.spyOn(api, "listParties").mockResolvedValue({
      items: [],
      page: 0,
      size: 20,
      total: 0,
    });

    render(<PeopleListPage />);
    expect(screen.getByLabelText("Loading people")).toBeInTheDocument();

    resolveForms(sampleForms);

    await waitFor(() => {
      expect(screen.getByText("No tenants found yet.")).toBeInTheDocument();
    });

    const addLinks = screen.getAllByRole("link", { name: /Add Tenants/i });
    expect(addLinks.length).toBeGreaterThanOrEqual(1);
    expect(addLinks[0]).toHaveAttribute(
      "href",
      "/app/w/ws-1/apps/app-1/parties/tenant/new"
    );
    expect(consoleErrorSpy).not.toHaveBeenCalled();
  });

  it("renders error state with retry and recovers on retry", async () => {
    vi.spyOn(api, "getForms").mockResolvedValue(sampleForms);
    const listSpy = vi
      .spyOn(api, "listParties")
      .mockRejectedValueOnce(new AppError(503, "The server is waking up. Please try again."))
      .mockResolvedValueOnce({
        items: [],
        page: 0,
        size: 20,
        total: 0,
      });

    render(<PeopleListPage />);

    await waitFor(() => {
      expect(
        screen.getByText("The server is waking up. Please try again.")
      ).toBeInTheDocument();
    });

    fireEvent.click(screen.getByRole("button", { name: /Try again/i }));

    await waitFor(() => {
      expect(screen.getByText("No tenants found yet.")).toBeInTheDocument();
    });
    expect(listSpy).toHaveBeenCalledTimes(2);
    expect(consoleErrorSpy).not.toHaveBeenCalled();
  });

  it("renders listColumns with formatted money and date, and re-fetches on search q and archived toggle", async () => {
    vi.spyOn(api, "getForms").mockResolvedValue(sampleForms);
    const listSpy = vi.spyOn(api, "listParties").mockResolvedValue({
      items: [
        {
          id: "p1",
          type: "tenant",
          displayName: "Ada Lovelace",
          version: 1,
          archived: false,
          remindersPaused: false,
          data: {
            full_name: "Ada Lovelace",
            monthly_rent: 125000,
            lease_end: "2026-12-31",
          },
        },
      ],
      page: 0,
      size: 20,
      total: 1,
    });

    render(<PeopleListPage />);

    await waitFor(() => {
      expect(screen.getAllByText("Ada Lovelace").length).toBeGreaterThanOrEqual(1);
    });

    expect(screen.getAllByText("$1,250.00").length).toBeGreaterThanOrEqual(1);
    expect(screen.getAllByText("Dec 31, 2026").length).toBeGreaterThanOrEqual(1);

    const searchInput = screen.getByLabelText("Search Tenants");
    fireEvent.change(searchInput, { target: { value: "Ada" } });
    fireEvent.click(screen.getByRole("button", { name: "Search" }));

    await waitFor(() => {
      expect(listSpy).toHaveBeenCalledWith("ws-1", "app-1", {
        type: "tenant",
        q: "Ada",
        archived: false,
        page: 0,
        size: 20,
      });
    });

    const archivedCheckbox = screen.getByLabelText("Include archived");
    fireEvent.click(archivedCheckbox);

    await waitFor(() => {
      expect(listSpy).toHaveBeenCalledWith("ws-1", "app-1", {
        type: "tenant",
        q: "Ada",
        archived: true,
        page: 0,
        size: 20,
      });
    });
    expect(consoleErrorSpy).not.toHaveBeenCalled();
  });

  it("shows not-found when partyType is unknown", async () => {
    mockPartyType = "unknown_type";
    vi.spyOn(api, "getForms").mockResolvedValue(sampleForms);
    vi.spyOn(api, "listParties").mockResolvedValue({
      items: [],
      page: 0,
      size: 20,
      total: 0,
    });

    render(<PeopleListPage />);

    await waitFor(() => {
      expect(screen.getByText("Not found.")).toBeInTheDocument();
    });
    expect(consoleErrorSpy).not.toHaveBeenCalled();
  });
});
