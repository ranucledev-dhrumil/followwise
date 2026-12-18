"use client";

import React, { useCallback, useEffect, useState } from "react";
import { useParams } from "next/navigation";
import {
  AlertCircle,
  CheckCircle2,
  Info,
  RefreshCw,
  Sparkles,
} from "lucide-react";
import {
  getApp,
  getMe,
  previewAiInterview,
  toAppError,
  updateAppDefinition,
  type AiInterviewResponse,
  type AppDetail,
} from "@/lib/api";
import { ErrorState } from "@/components/shared/ErrorState";
import { APP_ICON_OPTIONS, AppIcon } from "@/components/shared/AppIcon";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";

type LedgerMode = "charges" | "payroll" | "hidden";
type FieldType =
  | "text"
  | "email"
  | "phone"
  | "integer"
  | "money"
  | "date"
  | "boolean";

interface PartyFieldDef {
  id: string;
  label: string;
  type: string;
  required?: boolean;
}

interface PartyTypeDef {
  id: string;
  label: string;
  archived?: boolean;
  fields?: PartyFieldDef[];
}

interface ChecklistItemDef {
  id: string;
  label: string;
  required?: boolean;
  archived?: boolean;
}

interface ChecklistDef {
  id: string;
  label: string;
  partyType: string;
  archived?: boolean;
  items?: ChecklistItemDef[];
}

function toSnakeSlug(raw: string, fallbackPrefix = "item"): string {
  const cleaned = raw
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "");
  if (!cleaned) {
    return `${fallbackPrefix}_1`;
  }
  return /^[a-z]/.test(cleaned) ? cleaned : `${fallbackPrefix}_${cleaned}`;
}

function uniqueSlug(base: string, existingIds: Iterable<string>): string {
  const used = new Set(existingIds);
  if (!used.has(base)) return base;
  let idx = 2;
  while (used.has(`${base}_${idx}`)) {
    idx += 1;
  }
  return `${base}_${idx}`;
}

function resolveLedgerMode(definition: Record<string, unknown>): LedgerMode {
  const raw = definition.ledgerMode;
  if (raw === "charges" || raw === "payroll" || raw === "hidden") {
    return raw;
  }
  const schedules = Array.isArray(definition.chargeSchedules)
    ? definition.chargeSchedules
    : [];
  return schedules.length > 0 ? "charges" : "hidden";
}

function readPartyTypes(definition: Record<string, unknown>): PartyTypeDef[] {
  if (!Array.isArray(definition.partyTypes)) return [];
  return definition.partyTypes.filter(
    (item): item is PartyTypeDef =>
      Boolean(item) && typeof item === "object" && typeof (item as PartyTypeDef).id === "string"
  );
}

function readChecklists(definition: Record<string, unknown>): ChecklistDef[] {
  if (!Array.isArray(definition.documentChecklists)) return [];
  return definition.documentChecklists.filter(
    (item): item is ChecklistDef =>
      Boolean(item) && typeof item === "object" && typeof (item as ChecklistDef).id === "string"
  );
}

function readBlockLabels(
  definition: Record<string, unknown>,
  key: string
): string[] {
  const raw = definition[key];
  if (!Array.isArray(raw)) return [];
  return raw
    .map((item) => {
      if (item && typeof item === "object") {
        const obj = item as Record<string, unknown>;
        if (typeof obj.label === "string" && obj.label.trim()) return obj.label;
        if (typeof obj.id === "string" && obj.id.trim()) return obj.id;
      }
      return null;
    })
    .filter((v): v is string => v !== null);
}

export default function AppSettingsPage() {
  const params = useParams<{ workspaceId: string; appId: string }>();
  const workspaceId = params?.workspaceId ?? "";
  const appId = params?.appId ?? "";

  const [app, setApp] = useState<AppDetail | null>(null);
  const [isOwner, setIsOwner] = useState(false);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [notFound, setNotFound] = useState(false);

  const [ledgerMode, setLedgerMode] = useState<LedgerMode>("charges");
  const [appIcon, setAppIcon] = useState<string>("folder");

  const [fieldPartyType, setFieldPartyType] = useState("");
  const [fieldLabel, setFieldLabel] = useState("");
  const [fieldType, setFieldType] = useState<FieldType>("text");
  const [fieldRequired, setFieldRequired] = useState(false);

  const [docPartyType, setDocPartyType] = useState("");
  const [selectedChecklistId, setSelectedChecklistId] = useState("__new__");
  const [newChecklistLabel, setNewChecklistLabel] = useState("");
  const [docItemLabel, setDocItemLabel] = useState("");
  const [docItemRequired, setDocItemRequired] = useState(true);

  const [aiInstruction, setAiInstruction] = useState("");
  const [aiLoading, setAiLoading] = useState(false);
  const [aiError, setAiError] = useState<string | null>(null);
  const [aiStubNotice, setAiStubNotice] = useState(false);
  const [aiPreview, setAiPreview] = useState<AiInterviewResponse | null>(null);

  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [staleVersion, setStaleVersion] = useState(false);
  const [saveSuccess, setSaveSuccess] = useState<string | null>(null);

  const syncFormStateFromApp = useCallback((loaded: AppDetail) => {
    const def = (loaded.definition ?? {}) as Record<string, unknown>;
    setLedgerMode(resolveLedgerMode(def));
    const rawIcon = typeof def.icon === "string" && def.icon ? def.icon : loaded.appIcon;
    setAppIcon(rawIcon || "folder");
    const partyTypes = readPartyTypes(def);
    if (partyTypes.length > 0) {
      setFieldPartyType((prev) =>
        partyTypes.some((pt) => pt.id === prev) ? prev : partyTypes[0].id
      );
      setDocPartyType((prev) =>
        partyTypes.some((pt) => pt.id === prev) ? prev : partyTypes[0].id
      );
    }
    const checklists = readChecklists(def);
    if (checklists.length > 0) {
      setSelectedChecklistId((prev) =>
        prev === "__new__" || checklists.some((cl) => cl.id === prev)
          ? prev
          : checklists[0].id
      );
    } else {
      setSelectedChecklistId("__new__");
    }
  }, []);

  const loadData = useCallback(async () => {
    if (!workspaceId || !appId) return;
    try {
      const [appRes, meRes] = await Promise.all([
        getApp(workspaceId, appId),
        getMe().catch(() => null),
      ]);
      const ws = meRes?.workspaces?.find((w) => w.workspaceId === workspaceId);
      setIsOwner(ws?.role === "OWNER");
      setApp(appRes);
      syncFormStateFromApp(appRes);
      setLoadError(null);
      setNotFound(false);
      setStaleVersion(false);
    } catch (err) {
      const appErr = toAppError(err);
      if (appErr.status === 404) {
        setNotFound(true);
      } else {
        setLoadError(appErr.message);
      }
    } finally {
      setLoading(false);
    }
  }, [workspaceId, appId, syncFormStateFromApp]);

  useEffect(() => {
    let active = true;
    async function run() {
      if (active) {
        await loadData();
      }
    }
    void run();
    return () => {
      active = false;
    };
  }, [loadData]);

  const handleRetry = () => {
    setLoading(true);
    setLoadError(null);
    setSaveError(null);
    setStaleVersion(false);
    void loadData();
  };

  const persistDefinition = async (
    nextDefinition: Record<string, unknown>,
    note: string,
    successMessage: string
  ): Promise<boolean> => {
    if (!app) return false;
    setSaving(true);
    setSaveError(null);
    setSaveSuccess(null);
    setStaleVersion(false);
    try {
      const updated = await updateAppDefinition(workspaceId, appId, {
        expectedVersion: app.currentVersion,
        definition: nextDefinition,
        note,
      });
      setApp(updated);
      syncFormStateFromApp(updated);
      setSaveSuccess(`${successMessage} (version ${updated.currentVersion}).`);
      return true;
    } catch (err) {
      const appErr = toAppError(err);
      if (appErr.status === 409 && appErr.type === "stale_version") {
        setStaleVersion(true);
        setSaveError(
          "This app was updated elsewhere. Refresh to load the latest version before saving."
        );
      } else if (appErr.status === 409 && appErr.type === "app_archived") {
        setSaveError("This app is archived and cannot be modified.");
      } else if (appErr.status === 422) {
        setSaveError(
          appErr.message || "Validation failed. Check your changes and try again."
        );
      } else {
        setSaveError(appErr.message);
      }
      return false;
    } finally {
      setSaving(false);
    }
  };

  const handleSaveLedgerMode = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!app) return;
    const def = (app.definition ?? {}) as Record<string, unknown>;
    await persistDefinition(
      { ...def, ledgerMode },
      `Set ledgerMode to ${ledgerMode}`,
      "Ledger mode updated"
    );
  };

  const handleSaveAppIcon = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!app) return;
    const def = (app.definition ?? {}) as Record<string, unknown>;
    await persistDefinition(
      { ...def, icon: appIcon },
      `Set icon to ${appIcon}`,
      "App icon updated"
    );
  };

  const handleAddField = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!app) return;
    const trimmedLabel = fieldLabel.trim();
    if (!trimmedLabel) {
      setSaveError("Field label is required.");
      return;
    }
    const def = (app.definition ?? {}) as Record<string, unknown>;
    const partyTypes = readPartyTypes(def);
    const targetIdx = partyTypes.findIndex((pt) => pt.id === fieldPartyType);
    if (targetIdx === -1) {
      setSaveError("Select a valid people type.");
      return;
    }
    const target = partyTypes[targetIdx];
    const existingFields = Array.isArray(target.fields) ? target.fields : [];
    const newFieldId = uniqueSlug(
      toSnakeSlug(trimmedLabel, "field"),
      existingFields.map((f) => f.id)
    );

    const updatedPartyTypes = partyTypes.map((pt, idx) =>
      idx === targetIdx
        ? {
            ...pt,
            fields: [
              ...existingFields,
              {
                id: newFieldId,
                label: trimmedLabel,
                type: fieldType,
                required: fieldRequired,
              },
            ],
          }
        : pt
    );

    const ok = await persistDefinition(
      { ...def, partyTypes: updatedPartyTypes },
      `Add field ${newFieldId} to ${target.id}`,
      `Added field "${trimmedLabel}"`
    );
    if (ok) {
      setFieldLabel("");
      setFieldRequired(false);
    }
  };

  const handleAddDocumentItem = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!app) return;
    const trimmedItemLabel = docItemLabel.trim();
    if (!trimmedItemLabel) {
      setSaveError("Document item label is required.");
      return;
    }
    const def = (app.definition ?? {}) as Record<string, unknown>;
    const checklists = readChecklists(def);

    let updatedChecklists: ChecklistDef[];
    if (selectedChecklistId === "__new__") {
      const trimmedChecklistLabel = newChecklistLabel.trim();
      if (!trimmedChecklistLabel) {
        setSaveError("New checklist title is required.");
        return;
      }
      if (!docPartyType) {
        setSaveError("Select a people type for the checklist.");
        return;
      }
      const newChecklistId = uniqueSlug(
        toSnakeSlug(trimmedChecklistLabel, "checklist"),
        checklists.map((cl) => cl.id)
      );
      const newItemId = toSnakeSlug(trimmedItemLabel, "doc");
      updatedChecklists = [
        ...checklists,
        {
          id: newChecklistId,
          label: trimmedChecklistLabel,
          partyType: docPartyType,
          archived: false,
          items: [
            {
              id: newItemId,
              label: trimmedItemLabel,
              required: docItemRequired,
              archived: false,
            },
          ],
        },
      ];
    } else {
      const targetIdx = checklists.findIndex(
        (cl) => cl.id === selectedChecklistId
      );
      if (targetIdx === -1) {
        setSaveError("Select a valid checklist.");
        return;
      }
      const target = checklists[targetIdx];
      const existingItems = Array.isArray(target.items) ? target.items : [];
      const newItemId = uniqueSlug(
        toSnakeSlug(trimmedItemLabel, "doc"),
        existingItems.map((it) => it.id)
      );
      updatedChecklists = checklists.map((cl, idx) =>
        idx === targetIdx
          ? {
              ...cl,
              items: [
                ...existingItems,
                {
                  id: newItemId,
                  label: trimmedItemLabel,
                  required: docItemRequired,
                  archived: false,
                },
              ],
            }
          : cl
      );
    }

    const ok = await persistDefinition(
      { ...def, documentChecklists: updatedChecklists },
      `Add document item ${trimmedItemLabel}`,
      `Added document item "${trimmedItemLabel}"`
    );
    if (ok) {
      setDocItemLabel("");
      setNewChecklistLabel("");
    }
  };

  const handleAiPreview = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!app) return;
    const trimmed = aiInstruction.trim();
    if (!trimmed) {
      setAiError("Enter a refinement instruction first.");
      return;
    }
    setAiLoading(true);
    setAiError(null);
    setAiStubNotice(false);
    try {
      const res = await previewAiInterview(workspaceId, {
        businessDescription: trimmed,
        currentDefinition: (app.definition ?? {}) as Record<string, unknown>,
      });
      setAiPreview(res);
      if (res.provider === "stub") {
        setAiStubNotice(true);
      }
    } catch (err) {
      setAiError(toAppError(err).message);
    } finally {
      setAiLoading(false);
    }
  };

  const handleApplyAiRefinement = async () => {
    if (!aiPreview) return;
    const ok = await persistDefinition(
      aiPreview.definition,
      "Apply AI refinement",
      "Applied AI refinement"
    );
    if (ok) {
      setAiPreview(null);
      setAiInstruction("");
      setAiStubNotice(false);
    }
  };

  if (loading) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-8 w-48" />
        <Skeleton className="h-40 w-full" />
        <Skeleton className="h-40 w-full" />
      </div>
    );
  }

  if (notFound) {
    return (
      <ErrorState
        message="App not found."
        onRetry={handleRetry}
      />
    );
  }

  if (loadError || !app) {
    return (
      <ErrorState
        message={loadError ?? "Could not load app settings."}
        onRetry={handleRetry}
      />
    );
  }

  const definition = (app.definition ?? {}) as Record<string, unknown>;
  const partyTypes = readPartyTypes(definition);
  const checklists = readChecklists(definition);
  const generatedFieldId = fieldLabel.trim()
    ? toSnakeSlug(fieldLabel.trim(), "field")
    : "";

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold text-ink">App Settings</h1>
        <p className="mt-1 text-sm text-ink-muted">
          {app.name} · Version {app.currentVersion}
        </p>
      </div>

      {!isOwner && (
        <Alert>
          <Info className="h-4 w-4" />
          <AlertDescription>
            Only workspace owners can edit app settings. You are viewing a
            read-only summary.
          </AlertDescription>
        </Alert>
      )}

      {saveSuccess && (
        <Alert>
          <CheckCircle2 className="h-4 w-4 text-[#1E7A46] dark:text-emerald-400" />
          <AlertDescription>{saveSuccess}</AlertDescription>
        </Alert>
      )}

      {saveError && (
        <Alert variant="destructive">
          <AlertCircle className="h-4 w-4" />
          <AlertDescription className="flex flex-wrap items-center justify-between gap-2">
            <span>{saveError}</span>
            {staleVersion && (
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={handleRetry}
              >
                <RefreshCw className="mr-1.5 h-3.5 w-3.5" />
                Refresh app
              </Button>
            )}
          </AlertDescription>
        </Alert>
      )}

      {!isOwner ? (
        <div className="space-y-4 rounded-lg border border-subtle bg-card p-6">
          <div>
            <h2 className="text-base font-semibold text-ink">
              Configuration Summary
            </h2>
            <p className="mt-1 text-sm text-ink-muted">
              Ledger / Financial Mode:{" "}
              <span className="font-medium text-ink">
                {resolveLedgerMode(definition)}
              </span>
            </p>
          </div>
          <div>
            <h3 className="text-sm font-medium text-ink">People Types</h3>
            <ul className="mt-1 list-disc pl-5 text-sm text-ink-muted">
              {partyTypes.map((pt) => (
                <li key={pt.id}>
                  {pt.label} ({(pt.fields ?? []).length} fields)
                </li>
              ))}
            </ul>
          </div>
          <div>
            <h3 className="text-sm font-medium text-ink">
              Document Checklists
            </h3>
            {checklists.length === 0 ? (
              <p className="mt-1 text-sm text-ink-muted">
                No document checklists configured.
              </p>
            ) : (
              <ul className="mt-1 list-disc pl-5 text-sm text-ink-muted">
                {checklists.map((cl) => (
                  <li key={cl.id}>
                    {cl.label} ({(cl.items ?? []).length} items)
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      ) : (
        <div className="space-y-6">
          <form
            onSubmit={handleSaveAppIcon}
            className="space-y-4 rounded-lg border border-subtle bg-card p-6"
          >
            <div>
              <h2 className="text-base font-semibold text-ink">App Icon</h2>
              <p className="mt-1 text-sm text-ink-muted">
                Choose the icon shown in the sidebar, app list, and portal.
              </p>
            </div>
            <div
              role="group"
              aria-label="App icon"
              className="grid grid-cols-5 sm:grid-cols-10 gap-2 max-w-xl"
            >
              {APP_ICON_OPTIONS.map((opt) => {
                const active = appIcon === opt.key;
                return (
                  <button
                    key={opt.key}
                    type="button"
                    aria-label={opt.label}
                    aria-pressed={active}
                    title={opt.label}
                    onClick={() => setAppIcon(opt.key)}
                    className={`flex h-10 w-full items-center justify-center rounded-md border transition-colors ${
                      active
                        ? "border-primary bg-indigo-soft text-primary ring-2 ring-primary/20"
                        : "border-subtle bg-background text-ink-muted hover:text-ink hover:border-primary/50"
                    }`}
                  >
                    <AppIcon icon={opt.key} className="h-4 w-4" />
                  </button>
                );
              })}
            </div>
            <Button type="submit" disabled={saving}>
              Save app icon
            </Button>
          </form>

          <form
            onSubmit={handleSaveLedgerMode}
            className="space-y-4 rounded-lg border border-subtle bg-card p-6"
          >
            <div>
              <h2 className="text-base font-semibold text-ink">
                Ledger / Financial Mode
              </h2>
              <p className="mt-1 text-sm text-ink-muted">
                Choose how financial tracking appears across navigation, person
                details, and the portal.
              </p>
            </div>
            <div className="space-y-2">
              <Label htmlFor="ledger-mode-select">Ledger mode</Label>
              <select
                id="ledger-mode-select"
                value={ledgerMode}
                onChange={(e) => setLedgerMode(e.target.value as LedgerMode)}
                className="flex h-10 w-full max-w-md rounded-md border border-subtle bg-card px-3 py-2 text-sm text-ink"
              >
                <option value="charges">Charges &amp; Invoices (charges)</option>
                <option value="payroll">
                  Payroll &amp; Reimbursements (payroll)
                </option>
                <option value="hidden">
                  Hidden — no financial ledger (hidden)
                </option>
              </select>
            </div>
            <Button type="submit" disabled={saving}>
              Save ledger mode
            </Button>
          </form>

          <form
            onSubmit={handleAddField}
            className="space-y-4 rounded-lg border border-subtle bg-card p-6"
          >
            <div>
              <h2 className="text-base font-semibold text-ink">
                Add People Field
              </h2>
              <p className="mt-1 text-sm text-ink-muted">
                Add a new custom field to an existing people type. Existing
                fields cannot be removed or renamed.
              </p>
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-2">
                <Label htmlFor="field-party-type">People type</Label>
                <select
                  id="field-party-type"
                  value={fieldPartyType}
                  onChange={(e) => setFieldPartyType(e.target.value)}
                  className="flex h-10 w-full rounded-md border border-subtle bg-card px-3 py-2 text-sm text-ink"
                >
                  {partyTypes.map((pt) => (
                    <option key={pt.id} value={pt.id}>
                      {pt.label}
                    </option>
                  ))}
                </select>
              </div>
              <div className="space-y-2">
                <Label htmlFor="field-type-select">Field type</Label>
                <select
                  id="field-type-select"
                  value={fieldType}
                  onChange={(e) => setFieldType(e.target.value as FieldType)}
                  className="flex h-10 w-full rounded-md border border-subtle bg-card px-3 py-2 text-sm text-ink"
                >
                  <option value="text">Text</option>
                  <option value="email">Email</option>
                  <option value="phone">Phone</option>
                  <option value="integer">Integer</option>
                  <option value="money">Money</option>
                  <option value="date">Date</option>
                  <option value="boolean">Boolean</option>
                </select>
              </div>
            </div>
            <div className="space-y-2">
              <Label htmlFor="field-label-input">Field label</Label>
              <Input
                id="field-label-input"
                value={fieldLabel}
                onChange={(e) => setFieldLabel(e.target.value)}
                placeholder="e.g. Emergency Contact"
              />
              {generatedFieldId && (
                <p className="text-xs text-ink-muted">
                  Generated ID: <code>{generatedFieldId}</code>
                </p>
              )}
            </div>
            <label className="flex items-center gap-2 text-sm text-ink">
              <input
                type="checkbox"
                checked={fieldRequired}
                onChange={(e) => setFieldRequired(e.target.checked)}
                className="h-4 w-4 rounded border-subtle"
              />
              Required field
            </label>
            <Button type="submit" disabled={saving || partyTypes.length === 0}>
              Add field
            </Button>
          </form>

          <form
            onSubmit={handleAddDocumentItem}
            className="space-y-4 rounded-lg border border-subtle bg-card p-6"
          >
            <div>
              <h2 className="text-base font-semibold text-ink">
                Add Document Checklist / Item
              </h2>
              <p className="mt-1 text-sm text-ink-muted">
                Add a required or optional document item to an existing
                checklist or create a new checklist.
              </p>
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-2">
                <Label htmlFor="doc-checklist-select">Checklist</Label>
                <select
                  id="doc-checklist-select"
                  value={selectedChecklistId}
                  onChange={(e) => setSelectedChecklistId(e.target.value)}
                  className="flex h-10 w-full rounded-md border border-subtle bg-card px-3 py-2 text-sm text-ink"
                >
                  {checklists.map((cl) => (
                    <option key={cl.id} value={cl.id}>
                      {cl.label}
                    </option>
                  ))}
                  <option value="__new__">+ Create new checklist</option>
                </select>
              </div>
              {selectedChecklistId === "__new__" && (
                <div className="space-y-2">
                  <Label htmlFor="doc-party-type">Checklist people type</Label>
                  <select
                    id="doc-party-type"
                    value={docPartyType}
                    onChange={(e) => setDocPartyType(e.target.value)}
                    className="flex h-10 w-full rounded-md border border-subtle bg-card px-3 py-2 text-sm text-ink"
                  >
                    {partyTypes.map((pt) => (
                      <option key={pt.id} value={pt.id}>
                        {pt.label}
                      </option>
                    ))}
                  </select>
                </div>
              )}
            </div>
            {selectedChecklistId === "__new__" && (
              <div className="space-y-2">
                <Label htmlFor="new-checklist-label">New checklist title</Label>
                <Input
                  id="new-checklist-label"
                  value={newChecklistLabel}
                  onChange={(e) => setNewChecklistLabel(e.target.value)}
                  placeholder="e.g. Onboarding Documents"
                />
              </div>
            )}
            <div className="space-y-2">
              <Label htmlFor="doc-item-label">Document item label</Label>
              <Input
                id="doc-item-label"
                value={docItemLabel}
                onChange={(e) => setDocItemLabel(e.target.value)}
                placeholder="e.g. Signed Tax Form"
              />
            </div>
            <label className="flex items-center gap-2 text-sm text-ink">
              <input
                type="checkbox"
                checked={docItemRequired}
                onChange={(e) => setDocItemRequired(e.target.checked)}
                className="h-4 w-4 rounded border-subtle"
              />
              Required document
            </label>
            <Button type="submit" disabled={saving}>
              Add document item
            </Button>
          </form>

          <form
            onSubmit={handleAiPreview}
            className="space-y-4 rounded-lg border border-subtle bg-card p-6"
          >
            <div>
              <h2 className="flex items-center gap-2 text-base font-semibold text-ink">
                <Sparkles className="h-4 w-4 text-primary" />
                Refine with AI
              </h2>
              <p className="mt-1 text-sm text-ink-muted">
                Describe how you want to extend this app. Existing fields and
                blocks are preserved.
              </p>
            </div>
            <div className="space-y-2">
              <Label htmlFor="ai-refinement-input">Refinement instruction</Label>
              <textarea
                id="ai-refinement-input"
                rows={3}
                value={aiInstruction}
                onChange={(e) => setAiInstruction(e.target.value)}
                placeholder="e.g. Add a payroll ledger mode and an Emergency Contact phone field"
                className="w-full rounded-md border border-subtle bg-card px-3 py-2 text-sm text-ink"
              />
            </div>
            {aiError && (
              <Alert variant="destructive">
                <AlertCircle className="h-4 w-4" />
                <AlertDescription>{aiError}</AlertDescription>
              </Alert>
            )}
            {aiStubNotice && (
              <Alert>
                <Info className="h-4 w-4" />
                <AlertDescription>
                  AI provider is currently in stub mode (not configured).
                  Configure a live AI provider to generate tailored refinements.
                </AlertDescription>
              </Alert>
            )}
            <Button type="submit" variant="outline" disabled={aiLoading || saving}>
              {aiLoading ? "Generating preview..." : "Preview AI refinement"}
            </Button>

            {aiPreview && (
              <div className="space-y-3 rounded-md border border-subtle bg-surface p-4">
                <h3 className="text-sm font-semibold text-ink">
                  Proposed App Definition Preview
                </h3>
                <p className="text-sm text-ink-muted">
                  Ledger mode:{" "}
                  <span className="font-medium text-ink">
                    {resolveLedgerMode(aiPreview.definition)}
                  </span>
                </p>
                <p className="text-sm text-ink-muted">
                  People types:{" "}
                  <span className="font-medium text-ink">
                    {readBlockLabels(aiPreview.definition, "partyTypes").join(
                      ", "
                    ) || "None"}
                  </span>
                </p>
                <p className="text-sm text-ink-muted">
                  Document checklists:{" "}
                  <span className="font-medium text-ink">
                    {readBlockLabels(
                      aiPreview.definition,
                      "documentChecklists"
                    ).join(", ") || "None"}
                  </span>
                </p>
                <Button
                  type="button"
                  onClick={handleApplyAiRefinement}
                  disabled={saving}
                >
                  Apply AI refinement
                </Button>
              </div>
            )}
          </form>
        </div>
      )}
    </div>
  );
}
