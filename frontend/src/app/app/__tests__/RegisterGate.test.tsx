import React from "react";
import { describe, it, expect, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import RegisterPage from "../../(auth)/register/page";

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
}));

describe("RegisterGate", () => {
  it("requires invite code and terms checkbox", () => {
    render(<RegisterPage />);

    expect(screen.getByLabelText(/invite code/i)).toBeInTheDocument();
    expect(
      screen.getByRole("checkbox", { name: /terms/i })
    ).toBeInTheDocument();
  });
});
