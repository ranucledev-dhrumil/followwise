import React from "react";
import fs from "node:fs";
import path from "node:path";
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, screen, waitFor, fireEvent } from "@testing-library/react";
import { ThemeProvider } from "@/components/shared/ThemeProvider";
import { ThemeToggle } from "@/components/shared/ThemeToggle";
import { AppShell } from "../w/[workspaceId]/apps/[appId]/layout";
import * as api from "@/lib/api";

const mockPush = vi.fn();
const mockReplace = vi.fn();

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: mockPush, replace: mockReplace }),
  useParams: () => ({ workspaceId: "ws-1", appId: "app-1" }),
  usePathname: () => "/app/w/ws-1/apps/app-1",
}));

describe("ThemeAndShell", () => {
  let consoleErrorSpy: ReturnType<typeof vi.spyOn>;

  beforeEach(() => {
    vi.clearAllMocks();
    window.localStorage.clear();
    document.documentElement.classList.remove("dark");
    consoleErrorSpy = vi.spyOn(console, "error").mockImplementation(() => {});
  });

  afterEach(() => {
    consoleErrorSpy.mockRestore();
  });

  it("themeToggleSwitchesLightAndDarkAndPersists", () => {
    render(
      <ThemeProvider>
        <ThemeToggle />
      </ThemeProvider>
    );

    const toggleBtn = screen.getByRole("button", { name: "Switch to dark mode" });
    expect(document.documentElement.classList.contains("dark")).toBe(false);

    fireEvent.click(toggleBtn);
    expect(document.documentElement.classList.contains("dark")).toBe(true);
    expect(window.localStorage.getItem("fw_theme")).toBe("dark");

    const lightBtn = screen.getByRole("button", { name: "Switch to light mode" });
    fireEvent.click(lightBtn);
    expect(document.documentElement.classList.contains("dark")).toBe(false);
    expect(window.localStorage.getItem("fw_theme")).toBe("light");
    expect(consoleErrorSpy).not.toHaveBeenCalled();
  });

  it("sidebarCollapseTogglesAndPersistsInLocalStorage", async () => {
    vi.spyOn(api, "getForms").mockResolvedValue({
      definitionVersion: 1,
      appName: "Oak Rentals",
      appIcon: "building",
      timezone: "America/New_York",
      currency: "USD",
      partyTypes: [{ id: "tenant", label: "Tenants" }],
      recordTypes: [],
      checklists: [],
      chargeSchedules: [],
    });
    vi.spyOn(api, "listApps").mockResolvedValue([
      {
        id: "app-1",
        workspaceId: "ws-1",
        name: "Oak Rentals",
        templateKey: "rental-property-manager",
        appIcon: "building",
        currentVersion: 1,
      },
    ]);

    render(
      <ThemeProvider>
        <AppShell>
          <div>Shell body</div>
        </AppShell>
      </ThemeProvider>
    );

    await waitFor(() => {
      expect(
        screen.getByRole("button", { name: "Collapse sidebar" })
      ).toBeInTheDocument();
    });

    const collapseBtn = screen.getByRole("button", { name: "Collapse sidebar" });
    fireEvent.click(collapseBtn);

    expect(window.localStorage.getItem("fw_sidebar_collapsed")).toBe("true");
    expect(
      screen.getByRole("button", { name: "Expand sidebar" })
    ).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Expand sidebar" }));
    expect(window.localStorage.getItem("fw_sidebar_collapsed")).toBe("false");
    expect(consoleErrorSpy).not.toHaveBeenCalled();
  });

  it("noHardcodedLightOnlySurfacesInAppAndComponents", () => {
    const rootDir = path.resolve(__dirname, "../../..");
    const dirsToScan = [
      path.join(rootDir, "app"),
      path.join(rootDir, "components"),
    ];
    const forbidden = [
      "bg-white",
      "bg-[#F6F7F9]",
      "text-[#1B1F27]",
      "text-[#5B6472]",
      "border-[#E2E5EA]",
      "bg-[#E2E5EA]",
    ];

    const collectTsx = (dir: string): string[] => {
      const entries = fs.readdirSync(dir, { withFileTypes: true });
      const results: string[] = [];
      for (const entry of entries) {
        const full = path.join(dir, entry.name);
        if (entry.isDirectory()) {
          if (entry.name === "__tests__") continue;
          results.push(...collectTsx(full));
        } else if (entry.isFile() && entry.name.endsWith(".tsx")) {
          results.push(full);
        }
      }
      return results;
    };

    const violations: string[] = [];
    for (const dir of dirsToScan) {
      for (const file of collectTsx(dir)) {
        const content = fs.readFileSync(file, "utf8");
        for (const token of forbidden) {
          if (content.includes(token)) {
            violations.push(`${path.relative(rootDir, file)}: ${token}`);
          }
        }
      }
    }

    expect(violations).toEqual([]);
  });
});
