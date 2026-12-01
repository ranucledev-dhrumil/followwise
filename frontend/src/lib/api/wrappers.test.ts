import { describe, it, expect, vi, beforeEach } from "vitest";
import * as apiModule from "@/lib/api";
import {
  getMe,
  listTemplates,
  getTemplate,
  listApps,
  createApp,
  getApp,
  getForms,
  getDashboard,
  AppError,
} from "./index";

describe("typed API wrappers", () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it("getMe calls GET /api/me and returns typed response", async () => {
    const spy = vi.spyOn(apiModule, "apiFetch").mockResolvedValue(
      new Response(
        JSON.stringify({
          id: "u1",
          email: "owner@example.com",
          emailVerified: true,
          workspaces: [{ workspaceId: "w1", workspaceName: "Main", role: "OWNER" }],
        }),
        { status: 200, headers: { "Content-Type": "application/json" } }
      )
    );

    const res = await getMe();
    expect(spy).toHaveBeenCalledWith("/api/me", undefined);
    expect(res.email).toBe("owner@example.com");
    expect(res.workspaces[0].role).toBe("OWNER");
  });

  it("listTemplates and getTemplate call the expected paths", async () => {
    const spy = vi
      .spyOn(apiModule, "apiFetch")
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify([{ key: "rental-property-manager", name: "Rental Property Manager" }]),
          { status: 200 }
        )
      )
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ name: "Rental Property Manager" }), { status: 200 })
      );

    const list = await listTemplates();
    expect(spy).toHaveBeenNthCalledWith(1, "/api/templates", undefined);
    expect(list[0].key).toBe("rental-property-manager");

    const tpl = await getTemplate("rental-property-manager");
    expect(spy).toHaveBeenNthCalledWith(
      2,
      "/api/templates/rental-property-manager",
      undefined
    );
    expect(tpl).toEqual({ name: "Rental Property Manager" });
  });

  it("listApps, createApp, and getApp build correct methods, paths, and bodies", async () => {
    const spy = vi
      .spyOn(apiModule, "apiFetch")
      .mockResolvedValueOnce(
        new Response(JSON.stringify([{ id: "a1", workspaceId: "w1", name: "Rentals", templateKey: "rental-property-manager", currentVersion: 1 }]), { status: 200 })
      )
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ id: "a2", workspaceId: "w1", name: "Docs", templateKey: "client-document-tracker", currentVersion: 1 }), { status: 201 })
      )
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ id: "a2", workspaceId: "w1", name: "Docs", templateKey: "client-document-tracker", currentVersion: 1 }), { status: 200 })
      );

    const apps = await listApps("w1");
    expect(spy).toHaveBeenNthCalledWith(1, "/api/workspaces/w1/apps", undefined);
    expect(apps[0].id).toBe("a1");

    const created = await createApp("w1", {
      templateKey: "client-document-tracker",
      name: "Docs",
      timezone: "America/New_York",
    });
    expect(spy).toHaveBeenNthCalledWith(2, "/api/workspaces/w1/apps", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        templateKey: "client-document-tracker",
        name: "Docs",
        timezone: "America/New_York",
      }),
    });
    expect(created.id).toBe("a2");

    const detail = await getApp("w1", "a2");
    expect(spy).toHaveBeenNthCalledWith(3, "/api/workspaces/w1/apps/a2", undefined);
    expect(detail.name).toBe("Docs");
  });

  it("getForms and getDashboard call the expected paths with optional month", async () => {
    const spy = vi
      .spyOn(apiModule, "apiFetch")
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            definitionVersion: 1,
            appName: "Rentals",
            timezone: "America/New_York",
            currency: "USD",
            partyTypes: [{ id: "tenant", label: "Tenants" }],
            recordTypes: [],
            checklists: [],
            chargeSchedules: [],
          }),
          { status: 200 }
        )
      )
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            definitionVersion: 1,
            today: "2026-11-26",
            month: "2026-10",
            generatedAt: "2026-11-26T00:00:00Z",
            widgets: [],
          }),
          { status: 200 }
        )
      );

    const forms = await getForms("w1", "a1");
    expect(spy).toHaveBeenNthCalledWith(1, "/api/workspaces/w1/apps/a1/forms", undefined);
    expect(forms.partyTypes[0].label).toBe("Tenants");

    const dash = await getDashboard("w1", "a1", "2026-10");
    expect(spy).toHaveBeenNthCalledWith(
      2,
      "/api/workspaces/w1/apps/a1/dashboard?month=2026-10",
      undefined
    );
    expect(dash.month).toBe("2026-10");
  });

  it("maps 404 to fixed not-found message and 409 limit_exceeded to app-limit message", async () => {
    vi.spyOn(apiModule, "apiFetch")
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ detail: "secret not found" }), { status: 404 })
      )
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            type: "limit_exceeded",
            detail: "Workspace has reached the maximum number of apps",
          }),
          { status: 409 }
        )
      );

    await expect(getApp("w1", "missing")).rejects.toMatchObject({
      name: "AppError",
      status: 404,
      message: "Not found.",
    });

    try {
      await createApp("w1", { templateKey: "rental-property-manager", name: "X" });
      expect.unreachable("Expected createApp to throw");
    } catch (err) {
      expect(err).toBeInstanceOf(AppError);
      expect((err as AppError).status).toBe(409);
      expect((err as AppError).message).toBe(
        "You have reached the maximum number of apps for this workspace."
      );
    }
  });
});
