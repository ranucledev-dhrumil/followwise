import React from "react";
import { describe, it, expect } from "vitest";
import { render, screen } from "@testing-library/react";
import Home from "../../page";
import PrivacyPage from "../../privacy/page";
import TermsPage from "../../terms/page";

describe("LandingLegal", () => {
  it("landing page renders Sign in, Create account, template cards, and legal links", () => {
    render(<Home />);

    expect(
      screen.getByRole("heading", { name: /Calm, reliable tracking/i })
    ).toBeInTheDocument();
    expect(screen.getAllByRole("link", { name: "Sign in" })[0]).toHaveAttribute(
      "href",
      "/login"
    );
    expect(
      screen.getAllByRole("link", { name: "Create an account" })[0]
    ).toHaveAttribute("href", "/register");
    expect(screen.getByText("Rental Property Manager")).toBeInTheDocument();
    expect(screen.getByText("Client Document Tracker")).toBeInTheDocument();
    expect(
      screen.getByRole("link", { name: "Privacy Policy" })
    ).toHaveAttribute("href", "/privacy");
    expect(
      screen.getByRole("link", { name: "Terms of Service" })
    ).toHaveAttribute("href", "/terms");
  });

  it("privacy and terms pages render headings, draft notice, and Back to home link", () => {
    const { unmount } = render(<PrivacyPage />);
    expect(
      screen.getByRole("heading", { name: "Privacy Policy" })
    ).toBeInTheDocument();
    expect(screen.getByText(/Draft for legal review/i)).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Back to home" })).toHaveAttribute(
      "href",
      "/"
    );
    unmount();

    render(<TermsPage />);
    expect(
      screen.getByRole("heading", { name: "Terms of Service" })
    ).toBeInTheDocument();
    expect(screen.getByText(/Draft for legal review/i)).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Back to home" })).toHaveAttribute(
      "href",
      "/"
    );
  });
});
