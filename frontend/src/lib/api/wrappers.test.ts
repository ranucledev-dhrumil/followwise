import { describe, it, expect, vi, beforeEach } from "vitest";
import * as apiModule from "@/lib/api";
import {
  getMe,
  listTemplates,
  getTemplate,
  listApps,
  createApp,
  getApp,
  updateAppDefinition,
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
  assignChecklist,
  listPartyDocumentRequests,
  listDocumentRequests,
  getDocumentRequest,
  uploadDocument,
  downloadDocument,
  approveDocumentRequest,
  rejectDocumentRequest,
  updateDocumentDueDate,
  cancelDocumentRequest,
  purgeDocumentVersion,
  getReminderPreview,
  listReminderEvents,
  pausePartyReminders,
  resumePartyReminders,
  enableAppReminders,
  disableAppReminders,
  exportWorkspace,
  deleteWorkspace,
  getPartyPortalStatus,
  invitePartyToPortal,
  revokePartyPortalAccess,
  inspectPortalInvite,
  acceptPortalInvite,
  listPortalParties,
  getPortalPartySummary,
  uploadPortalDocument,
  downloadPortalDocument,
  getBilling,
  createBillingCheckout,
  createBillingPortal,
  previewAiInterview,
  createCustomApp,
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

  it("all 11 document wrappers send expected methods, URL-encoded X-Filename, raw body, blob download, and expectedVersion", async () => {
    const fileBlob = new Blob(["pdf-bytes"], { type: "application/pdf" });
    const spy = vi
      .spyOn(apiModule, "apiFetch")
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({ created: [], skippedExisting: 1 }),
          { status: 200 }
        )
      )
      .mockResolvedValueOnce(
        new Response(JSON.stringify([{ id: "dr1", label: "ID Card" }]), {
          status: 200,
        })
      )
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            items: [{ id: "dr1", label: "ID Card" }],
            page: 0,
            size: 20,
            total: 1,
          }),
          { status: 200 }
        )
      )
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({ id: "dr1", label: "ID Card", version: 1 }),
          { status: 200 }
        )
      )
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({ id: "dv1", versionNo: 1, originalFilename: "my id.pdf" }),
          { status: 201 }
        )
      )
      .mockResolvedValueOnce(
        new Response("downloaded-bytes", {
          status: 200,
          headers: { "Content-Type": "application/pdf" },
        })
      )
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ id: "dr1", status: "APPROVED", version: 2 }), {
          status: 200,
        })
      )
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ id: "dr1", status: "REJECTED", version: 3 }), {
          status: 200,
        })
      )
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ id: "dr1", dueDate: "2026-12-15", version: 4 }), {
          status: 200,
        })
      )
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ id: "dr1", status: "CANCELLED", version: 5 }), {
          status: 200,
        })
      )
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ id: "dv1", purgedAt: "2026-12-01T00:00:00Z" }), {
          status: 200,
        })
      );

    const assigned = await assignChecklist("w1", "a1", "p1", "onboarding");
    expect(spy).toHaveBeenNthCalledWith(
      1,
      "/api/workspaces/w1/apps/a1/parties/p1/document-requests",
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ checklistId: "onboarding" }),
      }
    );
    expect(assigned.skippedExisting).toBe(1);

    const partyReqs = await listPartyDocumentRequests("w1", "a1", "p1");
    expect(spy).toHaveBeenNthCalledWith(
      2,
      "/api/workspaces/w1/apps/a1/parties/p1/document-requests",
      undefined
    );
    expect(partyReqs[0].id).toBe("dr1");

    await listDocumentRequests("w1", "a1", {
      status: "PENDING",
      overdue: true,
      expiringWithinDays: 30,
      page: 0,
      size: 20,
    });
    expect(spy).toHaveBeenNthCalledWith(
      3,
      "/api/workspaces/w1/apps/a1/document-requests?status=PENDING&overdue=true&expiringWithinDays=30&page=0&size=20",
      undefined
    );

    await getDocumentRequest("w1", "a1", "dr1");
    expect(spy).toHaveBeenNthCalledWith(
      4,
      "/api/workspaces/w1/apps/a1/document-requests/dr1",
      undefined
    );

    await uploadDocument("w1", "a1", "dr1", fileBlob, "my id (final).pdf");
    expect(spy).toHaveBeenNthCalledWith(
      5,
      "/api/workspaces/w1/apps/a1/document-requests/dr1/documents",
      {
        method: "POST",
        headers: {
          "X-Filename": "my%20id%20(final).pdf",
          "Content-Type": "application/pdf",
        },
        body: fileBlob,
      }
    );

    const downloaded = await downloadDocument("w1", "a1", "dv1");
    expect(spy).toHaveBeenNthCalledWith(
      6,
      "/api/workspaces/w1/apps/a1/documents/dv1/download",
      undefined
    );
    expect(downloaded.size).toBe(16);
    expect(downloaded.type).toBe("application/pdf");

    await approveDocumentRequest("w1", "a1", "dr1", {
      expectedVersion: 1,
      expiresOn: "2027-01-01",
    });
    expect(spy).toHaveBeenNthCalledWith(
      7,
      "/api/workspaces/w1/apps/a1/document-requests/dr1/approve",
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ expectedVersion: 1, expiresOn: "2027-01-01" }),
      }
    );

    await rejectDocumentRequest("w1", "a1", "dr1", {
      expectedVersion: 2,
      reason: "Blurry scan",
    });
    expect(spy).toHaveBeenNthCalledWith(
      8,
      "/api/workspaces/w1/apps/a1/document-requests/dr1/reject",
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ expectedVersion: 2, reason: "Blurry scan" }),
      }
    );

    await updateDocumentDueDate("w1", "a1", "dr1", {
      expectedVersion: 3,
      dueDate: "2026-12-15",
    });
    expect(spy).toHaveBeenNthCalledWith(
      9,
      "/api/workspaces/w1/apps/a1/document-requests/dr1/due-date",
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ expectedVersion: 3, dueDate: "2026-12-15" }),
      }
    );

    await cancelDocumentRequest("w1", "a1", "dr1", { expectedVersion: 4 });
    expect(spy).toHaveBeenNthCalledWith(
      10,
      "/api/workspaces/w1/apps/a1/document-requests/dr1/cancel",
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ expectedVersion: 4 }),
      }
    );

    const purged = await purgeDocumentVersion("w1", "a1", "dv1");
    expect(spy).toHaveBeenNthCalledWith(
      11,
      "/api/workspaces/w1/apps/a1/documents/dv1/purge",
      { method: "POST" }
    );
    expect(purged.purgedAt).toBe("2026-12-01T00:00:00Z");
  });

  it("all 6 reminder wrappers send expected methods, paths, and bodies", async () => {
    const spy = vi
      .spyOn(apiModule, "apiFetch")
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            remindersEnabled: false,
            blockedByBacklog: false,
            capReached: false,
            scanLimitReached: false,
            items: [],
          }),
          { status: 200 }
        )
      )
      .mockResolvedValueOnce(
        new Response(JSON.stringify([{ id: "re1", status: "QUEUED" }]), {
          status: 200,
        })
      )
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({ id: "p1", remindersPaused: true, version: 2 }),
          { status: 200 }
        )
      )
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({ id: "p1", remindersPaused: false, version: 3 }),
          { status: 200 }
        )
      )
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ remindersEnabled: true }), { status: 200 })
      )
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ remindersEnabled: false }), {
          status: 200,
        })
      );

    const preview = await getReminderPreview("w1", "a1");
    expect(spy).toHaveBeenNthCalledWith(
      1,
      "/api/workspaces/w1/apps/a1/reminders/preview",
      undefined
    );
    expect(preview.remindersEnabled).toBe(false);

    const events = await listReminderEvents("w1", "a1", {
      status: "QUEUED",
      page: 0,
      size: 20,
    });
    expect(spy).toHaveBeenNthCalledWith(
      2,
      "/api/workspaces/w1/apps/a1/reminder-events?status=QUEUED&page=0&size=20",
      undefined
    );
    expect(events[0].id).toBe("re1");

    const paused = await pausePartyReminders("w1", "a1", "p1", 1);
    expect(spy).toHaveBeenNthCalledWith(
      3,
      "/api/workspaces/w1/apps/a1/parties/p1/reminders/pause",
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ expectedVersion: 1 }),
      }
    );
    expect(paused.remindersPaused).toBe(true);

    const resumed = await resumePartyReminders("w1", "a1", "p1", 2);
    expect(spy).toHaveBeenNthCalledWith(
      4,
      "/api/workspaces/w1/apps/a1/parties/p1/reminders/resume",
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ expectedVersion: 2 }),
      }
    );
    expect(resumed.remindersPaused).toBe(false);

    const enabled = await enableAppReminders("w1", "a1");
    expect(spy).toHaveBeenNthCalledWith(
      5,
      "/api/workspaces/w1/apps/a1/reminders/enable",
      { method: "POST" }
    );
    expect(enabled.remindersEnabled).toBe(true);

    const disabled = await disableAppReminders("w1", "a1");
    expect(spy).toHaveBeenNthCalledWith(
      6,
      "/api/workspaces/w1/apps/a1/reminders/disable",
      { method: "POST" }
    );
    expect(disabled.remindersEnabled).toBe(false);
  });

  it("exportWorkspace and deleteWorkspace call the expected endpoints", async () => {
    const spy = vi
      .spyOn(apiModule, "apiFetch")
      .mockResolvedValueOnce(
        new Response('{"workspace":{"id":"w1"}}', {
          status: 200,
          headers: { "Content-Type": "application/json" },
        })
      )
      .mockResolvedValueOnce(new Response(null, { status: 204 }));

    const blob = await exportWorkspace("w1");
    expect(spy).toHaveBeenNthCalledWith(1, "/api/workspaces/w1/export", undefined);
    expect(await blob.text()).toBe('{"workspace":{"id":"w1"}}');

    await deleteWorkspace("w1");
    expect(spy).toHaveBeenNthCalledWith(2, "/api/workspaces/w1", {
      method: "DELETE",
    });
  });

  it("portalWrappersCallExpectedEndpointsAndHeaders", async () => {
    const spy = vi
      .spyOn(apiModule, "apiFetch")
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ linked: false, pendingInvite: true }), {
          status: 200,
        })
      )
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            inviteId: "inv-1",
            emailMasked: "a***@example.com",
            expiresAt: "2026-12-23T00:00:00Z",
          }),
          { status: 201 }
        )
      )
      .mockResolvedValueOnce(new Response(null, { status: 204 }))
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            partyDisplayName: "Alice",
            appName: "Rentals",
            emailMasked: "a***@example.com",
            existingAccount: false,
          }),
          { status: 200 }
        )
      )
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({ accessToken: "tok", userId: "u1", email: "a@b.com" }),
          { status: 200 }
        )
      )
      .mockResolvedValueOnce(new Response(JSON.stringify([]), { status: 200 }))
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            party: { partyId: "p1", displayName: "Alice" },
            ledgerSummary: { totalChargedCents: 0, totalPaidCents: 0, balanceCents: 0 },
            charges: [],
            documentRequests: [],
          }),
          { status: 200 }
        )
      )
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({ id: "v1", versionNo: 1, originalFilename: "my doc.pdf" }),
          { status: 201 }
        )
      )
      .mockResolvedValueOnce(
        new Response("pdf-bytes", {
          status: 200,
          headers: { "Content-Disposition": 'attachment; filename="my doc.pdf"' },
        })
      );

    await getPartyPortalStatus("w1", "a1", "p1");
    expect(spy).toHaveBeenNthCalledWith(
      1,
      "/api/workspaces/w1/apps/a1/parties/p1/portal-status",
      undefined
    );

    await invitePartyToPortal("w1", "a1", "p1", "a@b.com");
    expect(spy).toHaveBeenNthCalledWith(
      2,
      "/api/workspaces/w1/apps/a1/parties/p1/portal-invite",
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: "a@b.com" }),
      }
    );

    await revokePartyPortalAccess("w1", "a1", "p1");
    expect(spy).toHaveBeenNthCalledWith(
      3,
      "/api/workspaces/w1/apps/a1/parties/p1/portal-access",
      { method: "DELETE" }
    );

    await inspectPortalInvite("tok 1");
    expect(spy).toHaveBeenNthCalledWith(
      4,
      "/api/auth/portal-invite?token=tok%201",
      undefined
    );

    await acceptPortalInvite({ token: "tok1", password: "Str0ngPass!123", termsAccepted: true });
    expect(spy).toHaveBeenNthCalledWith(5, "/api/auth/portal-accept", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "X-FollowWise-Client": "web",
      },
      body: JSON.stringify({ token: "tok1", password: "Str0ngPass!123", termsAccepted: true }),
    });

    await listPortalParties();
    expect(spy).toHaveBeenNthCalledWith(6, "/api/portal/parties", undefined);

    await getPortalPartySummary("p1");
    expect(spy).toHaveBeenNthCalledWith(7, "/api/portal/parties/p1/summary", undefined);

    const file = new File(["%PDF-1.4"], "my doc.pdf", { type: "application/pdf" });
    await uploadPortalDocument("p1", "r1", file);
    expect(spy).toHaveBeenNthCalledWith(
      8,
      "/api/portal/parties/p1/documents/r1/upload",
      {
        method: "POST",
        headers: {
          "X-Filename": "my%20doc.pdf",
          "Content-Type": "application/pdf",
        },
        body: file,
      }
    );

    const dl = await downloadPortalDocument("p1", "r1", "v1");
    expect(spy).toHaveBeenNthCalledWith(
      9,
      "/api/portal/parties/p1/documents/r1/versions/v1/download",
      undefined
    );
    expect(dl.filename).toBe("my doc.pdf");
    expect(await dl.blob.text()).toBe("pdf-bytes");
  });

  it("billingWrappersCallExpectedEndpoints", async () => {
    const spy = vi
      .spyOn(globalThis, "fetch")
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            planTier: "FREE",
            billingStatus: "NONE",
            provider: "stub",
            maxActiveApps: 5,
            activeAppsCount: 2,
            portalAvailable: false,
          }),
          { status: 200 }
        )
      )
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ url: "https://checkout.example/session-1" }), {
          status: 200,
        })
      )
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ url: "https://portal.example/session-2" }), {
          status: 200,
        })
      );

    const summary = await getBilling("ws 1");
    expect(summary.planTier).toBe("FREE");
    expect(spy).toHaveBeenNthCalledWith(
      1,
      "/api/workspaces/ws%201/billing",
      expect.anything()
    );

    const checkout = await createBillingCheckout("ws 1");
    expect(checkout.url).toBe("https://checkout.example/session-1");
    expect(spy).toHaveBeenNthCalledWith(
      2,
      "/api/workspaces/ws%201/billing/checkout",
      expect.objectContaining({ method: "POST" })
    );

    const portal = await createBillingPortal("ws 1");
    expect(portal.url).toBe("https://portal.example/session-2");
    expect(spy).toHaveBeenNthCalledWith(
      3,
      "/api/workspaces/ws%201/billing/portal",
      expect.objectContaining({ method: "POST" })
    );
  });

  it("aiWrappersCallExpectedEndpoints", async () => {
    const spy = vi
      .spyOn(globalThis, "fetch")
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            followUpQuestions: ["What currency?"],
            definition: { schemaVersion: 1, name: "Studio", partyTypes: [] },
            usedFallback: false,
            provider: "stub",
          }),
          { status: 200 }
        )
      )
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            id: "app-custom-1",
            workspaceId: "ws 1",
            name: "Studio",
            templateKey: "custom",
            currentVersion: 1,
            createdAt: "2026-12-17T00:00:00Z",
            updatedAt: "2026-12-17T00:00:00Z",
            definition: {},
          }),
          { status: 201 }
        )
      );

    const preview = await previewAiInterview("ws 1", {
      businessDescription: "Music studio",
    });
    expect(preview.provider).toBe("stub");
    expect(spy).toHaveBeenNthCalledWith(
      1,
      "/api/workspaces/ws%201/ai/interview",
      expect.objectContaining({
        method: "POST",
        body: JSON.stringify({ businessDescription: "Music studio" }),
      })
    );
    expect(
      new Headers(spy.mock.calls[0]?.[1]?.headers).get("Content-Type")
    ).toBe("application/json");

    const created = await createCustomApp("ws 1", {
      name: "Studio",
      timezone: "America/New_York",
      definition: { schemaVersion: 1, name: "Studio", partyTypes: [] },
    });
    expect(created.id).toBe("app-custom-1");
    expect(spy).toHaveBeenNthCalledWith(
      2,
      "/api/workspaces/ws%201/apps/custom",
      expect.objectContaining({
        method: "POST",
        body: JSON.stringify({
          name: "Studio",
          timezone: "America/New_York",
          definition: { schemaVersion: 1, name: "Studio", partyTypes: [] },
        }),
      })
    );
    expect(
      new Headers(spy.mock.calls[1]?.[1]?.headers).get("Content-Type")
    ).toBe("application/json");
  });

  it("updateAppDefinitionCallsExpectedEndpoint", async () => {
    const spy = vi
      .spyOn(globalThis, "fetch")
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            id: "app 1",
            workspaceId: "ws 1",
            name: "Tracker",
            templateKey: "custom",
            currentVersion: 2,
            createdAt: "2026-12-18T00:00:00Z",
            updatedAt: "2026-12-18T00:00:00Z",
            definition: { schemaVersion: 1, name: "Tracker", ledgerMode: "hidden", partyTypes: [] },
          }),
          { status: 200 }
        )
      );

    const updated = await updateAppDefinition("ws 1", "app 1", {
      expectedVersion: 1,
      definition: { schemaVersion: 1, name: "Tracker", ledgerMode: "hidden", partyTypes: [] },
      note: "Hide ledger",
    });
    expect(updated.currentVersion).toBe(2);
    expect(spy).toHaveBeenNthCalledWith(
      1,
      "/api/workspaces/ws%201/apps/app%201/definition",
      expect.objectContaining({
        method: "PUT",
        body: JSON.stringify({
          expectedVersion: 1,
          definition: { schemaVersion: 1, name: "Tracker", ledgerMode: "hidden", partyTypes: [] },
          note: "Hide ledger",
        }),
      })
    );
    expect(
      new Headers(spy.mock.calls[0]?.[1]?.headers).get("Content-Type")
    ).toBe("application/json");
  });
});
