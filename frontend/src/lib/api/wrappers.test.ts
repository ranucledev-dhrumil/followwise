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
  listParties,
  getParty,
  createParty,
  updateParty,
  archiveParty,
  restoreParty,
  listRecords,
  listCharges,
  getCharge,
  createCharge,
  recordPayment,
  reverseEntry,
  getPartyLedger,
  generateCharges,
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

  it("listParties, getParty, createParty, updateParty, archiveParty, restoreParty, and listRecords work and map 409 stale_version", async () => {
    const spy = vi
      .spyOn(apiModule, "apiFetch")
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            items: [
              {
                id: "p1",
                type: "tenant",
                displayName: "Ada Lovelace",
                version: 1,
                archived: false,
                remindersPaused: false,
                data: { full_name: "Ada Lovelace" },
              },
            ],
            page: 0,
            size: 20,
            total: 1,
          }),
          { status: 200 }
        )
      )
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            id: "p1",
            type: "tenant",
            displayName: "Ada Lovelace",
            version: 1,
            archived: false,
            remindersPaused: false,
            data: { full_name: "Ada Lovelace" },
          }),
          { status: 200 }
        )
      )
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            id: "p2",
            type: "tenant",
            displayName: "Grace Hopper",
            version: 1,
            archived: false,
            remindersPaused: false,
            data: { full_name: "Grace Hopper" },
          }),
          { status: 201 }
        )
      )
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            id: "p1",
            type: "tenant",
            displayName: "Ada Byron",
            version: 2,
            archived: false,
            remindersPaused: false,
            data: { full_name: "Ada Byron" },
          }),
          { status: 200 }
        )
      )
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            id: "p1",
            type: "tenant",
            displayName: "Ada Byron",
            version: 3,
            archived: true,
            remindersPaused: false,
            data: { full_name: "Ada Byron" },
          }),
          { status: 200 }
        )
      )
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            id: "p1",
            type: "tenant",
            displayName: "Ada Byron",
            version: 4,
            archived: false,
            remindersPaused: false,
            data: { full_name: "Ada Byron" },
          }),
          { status: 200 }
        )
      )
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            items: [
              {
                id: "r1",
                type: "unit",
                displayName: "Unit 1A",
                version: 1,
                archived: false,
                data: { unit_number: "1A" },
              },
            ],
            page: 0,
            size: 50,
            total: 1,
          }),
          { status: 200 }
        )
      )
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            type: "stale_version",
            detail: "Record was modified by another request. Please refresh.",
          }),
          { status: 409 }
        )
      );

    const page = await listParties("w1", "a1", {
      type: "tenant",
      q: "Ada",
      archived: false,
      page: 0,
      size: 20,
    });
    expect(spy).toHaveBeenNthCalledWith(
      1,
      "/api/workspaces/w1/apps/a1/parties?type=tenant&q=Ada&archived=false&page=0&size=20",
      undefined
    );
    expect(page.items[0].displayName).toBe("Ada Lovelace");

    const party = await getParty("w1", "a1", "p1");
    expect(spy).toHaveBeenNthCalledWith(2, "/api/workspaces/w1/apps/a1/parties/p1", undefined);
    expect(party.id).toBe("p1");

    const created = await createParty("w1", "a1", {
      type: "tenant",
      data: { full_name: "Grace Hopper" },
    });
    expect(spy).toHaveBeenNthCalledWith(3, "/api/workspaces/w1/apps/a1/parties", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ type: "tenant", data: { full_name: "Grace Hopper" } }),
    });
    expect(created.id).toBe("p2");

    const updated = await updateParty("w1", "a1", "p1", {
      expectedVersion: 1,
      data: { full_name: "Ada Byron" },
    });
    expect(spy).toHaveBeenNthCalledWith(4, "/api/workspaces/w1/apps/a1/parties/p1", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ expectedVersion: 1, data: { full_name: "Ada Byron" } }),
    });
    expect(updated.version).toBe(2);

    const archived = await archiveParty("w1", "a1", "p1");
    expect(spy).toHaveBeenNthCalledWith(5, "/api/workspaces/w1/apps/a1/parties/p1/archive", {
      method: "POST",
    });
    expect(archived.archived).toBe(true);

    const restored = await restoreParty("w1", "a1", "p1");
    expect(spy).toHaveBeenNthCalledWith(6, "/api/workspaces/w1/apps/a1/parties/p1/restore", {
      method: "POST",
    });
    expect(restored.archived).toBe(false);

    const records = await listRecords("w1", "a1", { type: "unit", size: 50 });
    expect(spy).toHaveBeenNthCalledWith(
      7,
      "/api/workspaces/w1/apps/a1/records?type=unit&size=50",
      undefined
    );
    expect(records.items[0].displayName).toBe("Unit 1A");

    await expect(
      updateParty("w1", "a1", "p1", { expectedVersion: 1, data: {} })
    ).rejects.toMatchObject({
      name: "AppError",
      status: 409,
      type: "stale_version",
      message: "Record was modified by another request. Please refresh.",
    });
  });

  it("listCharges, getCharge, createCharge, recordPayment, reverseEntry, getPartyLedger, and generateCharges work with Idempotency-Key", async () => {
    const spy = vi
      .spyOn(apiModule, "apiFetch")
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            items: [
              {
                id: "c1",
                label: "Nov Rent",
                amountCents: 120000,
                outstandingCents: 120000,
                currency: "USD",
                dueDate: "2026-11-01",
                status: "OPEN",
              },
            ],
            page: 0,
            size: 20,
            total: 1,
          }),
          { status: 200 }
        )
      )
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            id: "c1",
            label: "Nov Rent",
            amountCents: 120000,
            outstandingCents: 120000,
            currency: "USD",
            dueDate: "2026-11-01",
            status: "OPEN",
            entries: [],
          }),
          { status: 200 }
        )
      )
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            id: "e1",
            entryType: "CHARGE",
            amountCents: 5000,
            currency: "USD",
            label: "Late Fee",
          }),
          { status: 201 }
        )
      )
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            id: "e2",
            entryType: "PAYMENT",
            amountCents: 5000,
            currency: "USD",
          }),
          { status: 201 }
        )
      )
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            id: "e3",
            entryType: "REVERSAL",
            amountCents: 5000,
            currency: "USD",
            reversesEntryId: "e2",
          }),
          { status: 201 }
        )
      )
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            items: [],
            summary: {
              totalChargedCents: 125000,
              totalPaidCents: 0,
              balanceCents: 125000,
            },
            page: 0,
            size: 20,
            total: 0,
          }),
          { status: 200 }
        )
      )
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            dryRun: true,
            created: 2,
            skippedExisting: 1,
            skippedInvalid: 0,
            skippedLocked: 0,
            failed: 0,
          }),
          { status: 200 }
        )
      );

    const charges = await listCharges("w1", "a1", {
      status: "open",
      page: 0,
      size: 20,
    });
    expect(spy).toHaveBeenNthCalledWith(
      1,
      "/api/workspaces/w1/apps/a1/charges?status=open&page=0&size=20",
      undefined
    );
    expect(charges.items[0].id).toBe("c1");

    const charge = await getCharge("w1", "a1", "c1");
    expect(spy).toHaveBeenNthCalledWith(
      2,
      "/api/workspaces/w1/apps/a1/charges/c1",
      undefined
    );
    expect(charge.label).toBe("Nov Rent");

    await createCharge(
      "w1",
      "a1",
      "p1",
      { label: "Late Fee", amountCents: 5000, dueDate: "2026-11-05" },
      "idem-1"
    );
    expect(spy).toHaveBeenNthCalledWith(
      3,
      "/api/workspaces/w1/apps/a1/parties/p1/charges",
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Idempotency-Key": "idem-1",
        },
        body: JSON.stringify({
          label: "Late Fee",
          amountCents: 5000,
          dueDate: "2026-11-05",
        }),
      }
    );

    await recordPayment(
      "w1",
      "a1",
      "c1",
      { amountCents: 5000, paidOn: "2026-11-06", note: "Cash" },
      "idem-2"
    );
    expect(spy).toHaveBeenNthCalledWith(
      4,
      "/api/workspaces/w1/apps/a1/charges/c1/payments",
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Idempotency-Key": "idem-2",
        },
        body: JSON.stringify({
          amountCents: 5000,
          paidOn: "2026-11-06",
          note: "Cash",
        }),
      }
    );

    await reverseEntry("w1", "a1", "e2", { reason: "Duplicate" }, "idem-3");
    expect(spy).toHaveBeenNthCalledWith(
      5,
      "/api/workspaces/w1/apps/a1/ledger/e2/reverse",
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Idempotency-Key": "idem-3",
        },
        body: JSON.stringify({ reason: "Duplicate" }),
      }
    );

    const ledger = await getPartyLedger("w1", "a1", "p1", { page: 0, size: 20 });
    expect(spy).toHaveBeenNthCalledWith(
      6,
      "/api/workspaces/w1/apps/a1/parties/p1/ledger?page=0&size=20",
      undefined
    );
    expect(ledger.summary.balanceCents).toBe(125000);

    const gen = await generateCharges("w1", "a1", true);
    expect(spy).toHaveBeenNthCalledWith(
      7,
      "/api/workspaces/w1/apps/a1/charges/generate?dryRun=true",
      { method: "POST" }
    );
    expect(gen.created).toBe(2);
  });
});
