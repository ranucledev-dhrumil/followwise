import React from "react";
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, screen, waitFor, fireEvent } from "@testing-library/react";
import AppDashboardPage from "../w/[workspaceId]/apps/[appId]/page";
import * as api from "@/lib/api";

vi.mock("next/navigation", () => ({
  useParams: () => ({ workspaceId: "ws-1", appId: "app-1" }),
}));

function makeDashboard(
  widgets: api.WidgetResult[],
  overrides?: Partial<api.DashboardResponse>
): api.DashboardResponse {
  return {
    definitionVersion: 1,
    today: "2026-11-26",
    month: "2026-11",
    generatedAt: "2026-11-26T10:00:00Z",
    widgets,
    ...overrides,
  };
}

describe("AppDashboardPage", () => {
  let consoleErrorSpy: ReturnType<typeof vi.spyOn>;

  beforeEach(() => {
    vi.clearAllMocks();
    consoleErrorSpy = vi.spyOn(console, "error").mockImplementation(() => {});
  });

  afterEach(() => {
    consoleErrorSpy.mockRestore();
  });

  it("renders count_overdue_charges", async () => {
    vi.spyOn(api, "getDashboard").mockResolvedValue(
      makeDashboard([
        { id: "w1", type: "count_overdue_charges", label: "Overdue Charges", status: "OK", data: { count: 4 } },
      ])
    );
    render(<AppDashboardPage />);
    await waitFor(() => expect(screen.getByText("Overdue Charges")).toBeInTheDocument());
    expect(screen.getByText("4")).toBeInTheDocument();
  });

  it("renders sum_overdue_charges", async () => {
    vi.spyOn(api, "getDashboard").mockResolvedValue(
      makeDashboard([
        { id: "w2", type: "sum_overdue_charges", label: "Overdue Total", status: "OK", data: { cents: 250000, currency: "USD" } },
      ])
    );
    render(<AppDashboardPage />);
    await waitFor(() => expect(screen.getByText("$2,500.00")).toBeInTheDocument());
  });

  it("renders count_overdue_docs", async () => {
    vi.spyOn(api, "getDashboard").mockResolvedValue(
      makeDashboard([
        { id: "w3", type: "count_overdue_docs", label: "Overdue Docs", status: "OK", data: { count: 7 } },
      ])
    );
    render(<AppDashboardPage />);
    await waitFor(() => expect(screen.getByText("7")).toBeInTheDocument());
  });

  it("renders sum_expected_period", async () => {
    vi.spyOn(api, "getDashboard").mockResolvedValue(
      makeDashboard([
        { id: "w4", type: "sum_expected_period", label: "Expected Rent", status: "OK", data: { cents: 500000, currency: "USD" } },
      ])
    );
    render(<AppDashboardPage />);
    await waitFor(() => expect(screen.getByText("$5,000.00")).toBeInTheDocument());
  });

  it("renders sum_collected_period", async () => {
    vi.spyOn(api, "getDashboard").mockResolvedValue(
      makeDashboard([
        { id: "w5", type: "sum_collected_period", label: "Collected Rent", status: "OK", data: { cents: 300000, currency: "USD" } },
      ])
    );
    render(<AppDashboardPage />);
    await waitFor(() => expect(screen.getByText("$3,000.00")).toBeInTheDocument());
  });

  it("renders list_overdue_parties", async () => {
    vi.spyOn(api, "getDashboard").mockResolvedValue(
      makeDashboard([
        {
          id: "w6",
          type: "list_overdue_parties",
          label: "Overdue Tenants",
          status: "OK",
          data: {
            totalCount: 1,
            items: [{ partyId: "p1", displayName: "Jane Doe", overdueCents: 150000, oldestDueDate: "2026-10-01", overdueChargeCount: 2 }],
          },
        },
      ])
    );
    render(<AppDashboardPage />);
    await waitFor(() => expect(screen.getByText("Jane Doe")).toBeInTheDocument());
    expect(screen.getByText("Showing 1 of 1")).toBeInTheDocument();
  });

  it("renders list_expiring_leases", async () => {
    vi.spyOn(api, "getDashboard").mockResolvedValue(
      makeDashboard([
        {
          id: "w7",
          type: "list_expiring_leases",
          label: "Expiring Leases",
          status: "OK",
          data: {
            totalCount: 1,
            items: [{ partyId: "p2", displayName: "Bob Smith", date: "2026-12-31", daysLeft: 35 }],
          },
        },
      ])
    );
    render(<AppDashboardPage />);
    await waitFor(() => expect(screen.getByText("Bob Smith")).toBeInTheDocument());
    expect(screen.getByText(/35 days left/)).toBeInTheDocument();
  });

  it("renders list_missing_docs", async () => {
    vi.spyOn(api, "getDashboard").mockResolvedValue(
      makeDashboard([
        {
          id: "w8",
          type: "list_missing_docs",
          label: "Missing Documents",
          status: "OK",
          data: {
            totalCount: 1,
            items: [{ partyId: "p3", displayName: "Acme Corp", missingCount: 3, oldestDueDate: "2026-11-20" }],
          },
        },
      ])
    );
    render(<AppDashboardPage />);
    await waitFor(() => expect(screen.getByText("Acme Corp")).toBeInTheDocument());
    expect(screen.getByText(/3 missing/)).toBeInTheDocument();
  });

  it("renders list_expiring_docs", async () => {
    vi.spyOn(api, "getDashboard").mockResolvedValue(
      makeDashboard([
        {
          id: "w9",
          type: "list_expiring_docs",
          label: "Expiring Documents",
          status: "OK",
          data: {
            totalCount: 1,
            items: [{ requestId: "r1", partyId: "p4", displayName: "Alice", label: "Photo ID", expiresOn: "2026-12-15", daysLeft: 19 }],
          },
        },
      ])
    );
    render(<AppDashboardPage />);
    await waitFor(() => expect(screen.getByText(/Alice — Photo ID/)).toBeInTheDocument());
  });

  it("renders completion_pct_by_party", async () => {
    vi.spyOn(api, "getDashboard").mockResolvedValue(
      makeDashboard([
        {
          id: "w10",
          type: "completion_pct_by_party",
          label: "Checklist Completion",
          status: "OK",
          data: {
            overallPct: 75,
            totalCount: 1,
            items: [{ partyId: "p5", displayName: "Delta LLC", pct: 75, requiredCount: 4, approvedCount: 3 }],
          },
        },
      ])
    );
    render(<AppDashboardPage />);
    await waitFor(() => expect(screen.getByText("Checklist Completion (75%)")).toBeInTheDocument());
    expect(screen.getByText("75% (3 of 4)")).toBeInTheDocument();
  });

  it("renders UNAVAILABLE widget with plain reason", async () => {
    vi.spyOn(api, "getDashboard").mockResolvedValue(
      makeDashboard([
        { id: "w11", type: "list_expiring_leases", label: "Expiring Leases", status: "UNAVAILABLE", reason: "No lease_end field configured" },
      ])
    );
    render(<AppDashboardPage />);
    await waitFor(() => expect(screen.getByText("Unavailable: No lease_end field configured")).toBeInTheDocument());
  });

  it("renders unknown widget type as a neutral card without crashing", async () => {
    vi.spyOn(api, "getDashboard").mockResolvedValue(
      makeDashboard([
        { id: "w12", type: "future_widget_xyz", label: "Future Widget", status: "OK", data: {} },
      ])
    );
    render(<AppDashboardPage />);
    await waitFor(() => expect(screen.getByText("Widget unavailable")).toBeInTheDocument());
  });

  it("renders generatedAt as Updated and keeps month selector anchored on today after selecting +24", async () => {
    const spy = vi
      .spyOn(api, "getDashboard")
      .mockResolvedValueOnce(makeDashboard([], { today: "2026-11-26", month: "2026-11" }))
      .mockResolvedValueOnce(makeDashboard([], { today: "2026-11-26", month: "2028-11" }));

    render(<AppDashboardPage />);
    await waitFor(() => expect(screen.getByText(/Updated:/)).toBeInTheDocument());

    const selector = screen.getByLabelText("Month selector") as HTMLSelectElement;
    expect(selector.options).toHaveLength(49);
    expect(selector.options[0].value).toBe("2024-11");
    expect(selector.options[48].value).toBe("2028-11");

    fireEvent.change(selector, { target: { value: "2028-11" } });
    await waitFor(() => {
      expect(spy).toHaveBeenCalledWith("ws-1", "app-1", "2028-11");
    });

    // Still anchored on today (2026-11) -> 49 options, max still 2028-11
    expect(selector.options).toHaveLength(49);
    expect(selector.options[0].value).toBe("2024-11");
    expect(selector.options[48].value).toBe("2028-11");
    expect(consoleErrorSpy).not.toHaveBeenCalled();
  });

  it("shows retry message on dashboard_timeout 503", async () => {
    vi.spyOn(api, "getDashboard").mockRejectedValue(
      new api.AppError(503, "Dashboard is taking too long. Try again.", { type: "dashboard_timeout" })
    );
    render(<AppDashboardPage />);
    await waitFor(() => {
      expect(screen.getByText("Dashboard is taking too long. Try again.")).toBeInTheDocument();
    });
    expect(screen.getByRole("button", { name: /try again/i })).toBeInTheDocument();
    expect(consoleErrorSpy).not.toHaveBeenCalled();
  });
});
