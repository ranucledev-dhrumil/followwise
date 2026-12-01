import React from "react";
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, screen, waitFor, fireEvent } from "@testing-library/react";
import ChargeDetailPage from "../w/[workspaceId]/apps/[appId]/charges/[chargeId]/page";
import * as api from "@/lib/api";
import { AppError } from "@/lib/api";

vi.mock("next/navigation", () => ({
  useParams: () => ({ workspaceId: "ws-1", appId: "app-1", chargeId: "c1" }),
  useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
}));

describe("ChargeDetail", () => {
  let consoleErrorSpy: ReturnType<typeof vi.spyOn>;

  beforeEach(() => {
    vi.clearAllMocks();
    consoleErrorSpy = vi.spyOn(console, "error").mockImplementation(() => {});
  });

  afterEach(() => {
    consoleErrorSpy.mockRestore();
  });

  it("validates payment, sends Idempotency-Key, handles 409 payment_exceeds_outstanding, and disables while pending", async () => {
    vi.spyOn(api, "getCharge")
      .mockResolvedValueOnce({
        id: "c1",
        label: "November Rent",
        amountCents: 120000,
        outstandingCents: 120000,
        currency: "USD",
        dueDate: "2026-11-01",
        status: "OPEN",
        entries: [
          {
            id: "e1",
            entryType: "CHARGE",
            amountCents: 120000,
            currency: "USD",
            dueDate: "2026-11-01",
          },
        ],
      })
      .mockResolvedValueOnce({
        id: "c1",
        label: "November Rent",
        amountCents: 120000,
        outstandingCents: 0,
        currency: "USD",
        dueDate: "2026-11-01",
        status: "PAID",
        entries: [
          {
            id: "e1",
            entryType: "CHARGE",
            amountCents: 120000,
            currency: "USD",
            dueDate: "2026-11-01",
          },
          {
            id: "e2",
            entryType: "PAYMENT",
            amountCents: 120000,
            currency: "USD",
            paidOn: "2026-11-02",
          },
        ],
      });

    let resolvePay!: (val: api.EntryItem) => void;
    const paySpy = vi
      .spyOn(api, "recordPayment")
      .mockRejectedValueOnce(
        new AppError(409, "Payment exceeds outstanding balance.", {
          type: "payment_exceeds_outstanding",
        })
      )
      .mockReturnValueOnce(
        new Promise((res) => {
          resolvePay = res;
        })
      );

    render(<ChargeDetailPage />);

    await waitFor(() => {
      expect(
        screen.getByRole("heading", { name: "November Rent" })
      ).toBeInTheDocument();
    });

    // Invalid amount -> validation error
    fireEvent.change(screen.getByLabelText(/Amount/i), {
      target: { value: "abc" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Record payment" }));
    await waitFor(() => {
      expect(
        screen.getByText(/Enter a valid positive amount/i)
      ).toBeInTheDocument();
    });
    expect(paySpy).not.toHaveBeenCalled();

    // Over-payment -> 409 conflict
    fireEvent.change(screen.getByLabelText(/Amount/i), {
      target: { value: "1500.00" },
    });
    fireEvent.change(screen.getByLabelText(/Paid on/i), {
      target: { value: "2026-11-02" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Record payment" }));
    await waitFor(() => {
      expect(
        screen.getByText("Payment exceeds outstanding balance.")
      ).toBeInTheDocument();
    });

    // Valid payment -> pending disable and Idempotency-Key
    fireEvent.change(screen.getByLabelText(/Amount/i), {
      target: { value: "1200.00" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Record payment" }));
    await waitFor(() => {
      expect(
        screen.getByRole("button", { name: "Recording..." })
      ).toBeDisabled();
    });
    expect(paySpy).toHaveBeenNthCalledWith(
      2,
      "ws-1",
      "app-1",
      "c1",
      { amountCents: 120000, paidOn: "2026-11-02", note: undefined },
      expect.any(String)
    );

    resolvePay({
      id: "e2",
      entryType: "PAYMENT",
      amountCents: 120000,
      currency: "USD",
    });

    await waitFor(() => {
      expect(screen.getByText("Paid")).toBeInTheDocument();
    });
    expect(consoleErrorSpy).not.toHaveBeenCalled();
  });

  it("reverses an entry with reason and Idempotency-Key", async () => {
    vi.spyOn(api, "getCharge")
      .mockResolvedValueOnce({
        id: "c1",
        label: "November Rent",
        amountCents: 120000,
        outstandingCents: 0,
        currency: "USD",
        dueDate: "2026-11-01",
        status: "PAID",
        entries: [
          {
            id: "e2",
            entryType: "PAYMENT",
            amountCents: 120000,
            currency: "USD",
            paidOn: "2026-11-02",
          },
        ],
      })
      .mockResolvedValueOnce({
        id: "c1",
        label: "November Rent",
        amountCents: 120000,
        outstandingCents: 120000,
        currency: "USD",
        dueDate: "2026-11-01",
        status: "OPEN",
        entries: [
          {
            id: "e2",
            entryType: "PAYMENT",
            amountCents: 120000,
            currency: "USD",
            paidOn: "2026-11-02",
          },
          {
            id: "e3",
            entryType: "REVERSAL",
            amountCents: 120000,
            currency: "USD",
            reversesEntryId: "e2",
          },
        ],
      });

    const revSpy = vi.spyOn(api, "reverseEntry").mockResolvedValue({
      id: "e3",
      entryType: "REVERSAL",
      amountCents: 120000,
      currency: "USD",
      reversesEntryId: "e2",
    });

    render(<ChargeDetailPage />);

    await waitFor(() => {
      expect(screen.getByRole("button", { name: /Reverse/i })).toBeInTheDocument();
    });

    fireEvent.click(screen.getByRole("button", { name: /Reverse/i }));
    fireEvent.change(screen.getByLabelText(/Reason for reversal/i), {
      target: { value: "Check bounced" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Confirm reversal" }));

    await waitFor(() => {
      expect(revSpy).toHaveBeenCalledWith(
        "ws-1",
        "app-1",
        "e2",
        { reason: "Check bounced" },
        expect.any(String)
      );
      expect(screen.getByText("(Reversed)")).toBeInTheDocument();
    });
    expect(consoleErrorSpy).not.toHaveBeenCalled();
  });
});
