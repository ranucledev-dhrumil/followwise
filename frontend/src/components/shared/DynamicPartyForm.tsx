"use client";

import React, { useEffect, useState } from "react";
import {
  listParties,
  listRecords,
  type PartyTypeForm,
} from "@/lib/api";
import { formatCentsForInput, parseMoneyToCents } from "@/lib/format";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Alert, AlertDescription } from "@/components/ui/alert";

type FieldForm = NonNullable<PartyTypeForm["fields"]>[number];

interface RefOption {
  id: string;
  label: string;
}

export interface DynamicPartyFormProps {
  partyTypeForm: PartyTypeForm;
  mode: "create" | "edit";
  initialData?: Record<string, unknown>;
  workspaceId: string;
  appId: string;
  onSubmit: (data: Record<string, unknown>) => Promise<void> | void;
  submitting: boolean;
  error?: string | null;
  submitLabel?: string;
}

function toInitialFieldValue(
  field: FieldForm,
  initialData?: Record<string, unknown>
): string | boolean {
  const id = field.id ?? "";
  const raw = initialData?.[id];
  if (field.type === "boolean") {
    return Boolean(raw);
  }
  if (raw === undefined || raw === null) {
    return "";
  }
  if (field.type === "money" && typeof raw === "number") {
    return formatCentsForInput(raw);
  }
  return String(raw);
}

function buildInitialValues(
  fields: FieldForm[],
  initialData?: Record<string, unknown>
): Record<string, string | boolean> {
  const values: Record<string, string | boolean> = {};
  for (const field of fields) {
    if (!field.id || field.hidden) continue;
    values[field.id] = toInitialFieldValue(field, initialData);
  }
  return values;
}

function validateAndBuildPayload(
  fields: FieldForm[],
  values: Record<string, string | boolean>
): { payload: Record<string, unknown>; errors: Record<string, string> } {
  const payload: Record<string, unknown> = {};
  const errors: Record<string, string> = {};

  for (const field of fields) {
    const id = field.id;
    if (!id || field.hidden || field.readOnly) continue;

    const label = field.label || id;
    const rawVal = values[id];
    const constraints = (field.constraints ?? {}) as Record<string, unknown>;

    if (field.type === "boolean") {
      payload[id] = Boolean(rawVal);
      continue;
    }

    const strVal = typeof rawVal === "string" ? rawVal.trim() : "";

    if (!strVal) {
      if (field.required) {
        errors[id] = `${label} is required.`;
      }
      continue;
    }

    if (
      typeof constraints.minLength === "number" &&
      strVal.length < constraints.minLength
    ) {
      errors[id] = `${label} must be at least ${constraints.minLength} characters.`;
      continue;
    }
    if (
      typeof constraints.maxLength === "number" &&
      strVal.length > constraints.maxLength
    ) {
      errors[id] = `${label} must be at most ${constraints.maxLength} characters.`;
      continue;
    }

    if (field.type === "integer") {
      if (!/^-?\d+$/.test(strVal)) {
        errors[id] = `${label} must be a whole number.`;
        continue;
      }
      const num = Number.parseInt(strVal, 10);
      if (typeof constraints.min === "number" && num < constraints.min) {
        errors[id] = `${label} must be at least ${constraints.min}.`;
        continue;
      }
      if (typeof constraints.max === "number" && num > constraints.max) {
        errors[id] = `${label} must be at most ${constraints.max}.`;
        continue;
      }
      payload[id] = num;
      continue;
    }

    if (field.type === "money") {
      const cents = parseMoneyToCents(strVal);
      if (cents === null) {
        errors[id] = `${label} must be a valid amount (for example 12.34).`;
        continue;
      }
      if (typeof constraints.minCents === "number" && cents < constraints.minCents) {
        errors[id] = `${label} is below the minimum allowed amount.`;
        continue;
      }
      if (typeof constraints.maxCents === "number" && cents > constraints.maxCents) {
        errors[id] = `${label} exceeds the maximum allowed amount.`;
        continue;
      }
      payload[id] = cents;
      continue;
    }

    if (field.type === "date") {
      if (!/^\d{4}-\d{2}-\d{2}$/.test(strVal)) {
        errors[id] = `${label} must be a valid date (YYYY-MM-DD).`;
        continue;
      }
      payload[id] = strVal;
      continue;
    }

    payload[id] = strVal;
  }

  return { payload, errors };
}

export function DynamicPartyForm({
  partyTypeForm,
  mode,
  initialData,
  workspaceId,
  appId,
  onSubmit,
  submitting,
  error,
  submitLabel,
}: DynamicPartyFormProps) {
  const visibleFields = (partyTypeForm.fields ?? []).filter((f) => !f.hidden);

  const [values, setValues] = useState<Record<string, string | boolean>>(() =>
    buildInitialValues(visibleFields, initialData)
  );
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [refOptions, setRefOptions] = useState<Record<string, RefOption[]>>({});

  useEffect(() => {
    let active = true;
    const refFields = visibleFields.filter(
      (f) => (f.type === "party_ref" || f.type === "record_ref") && f.target
    );
    if (refFields.length === 0) return;

    async function loadRefs() {
      const entries = await Promise.all(
        refFields.map(async (f) => {
          const id = f.id ?? "";
          try {
            if (f.type === "party_ref") {
              const res = await listParties(workspaceId, appId, {
                type: f.target,
                archived: false,
                size: 50,
              });
              return [
                id,
                res.items.map((item) => ({
                  id: item.id,
                  label: item.displayName || item.id,
                })),
              ] as const;
            }
            const res = await listRecords(workspaceId, appId, {
              type: f.target,
              archived: false,
              size: 50,
            });
            return [
              id,
              res.items.map((item) => ({
                id: item.id,
                label: item.displayName || item.id,
              })),
            ] as const;
          } catch {
            return [id, []] as const;
          }
        })
      );

      if (!active) return;
      const next: Record<string, RefOption[]> = {};
      for (const [k, opts] of entries) {
        next[k] = [...opts];
      }
      setRefOptions(next);
    }

    void loadRefs();
    return () => {
      active = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [workspaceId, appId, partyTypeForm.id]);

  const handleChange = (fieldId: string, nextValue: string | boolean) => {
    setValues((prev) => ({ ...prev, [fieldId]: nextValue }));
    setFieldErrors((prev) => {
      if (!prev[fieldId]) return prev;
      const copy = { ...prev };
      delete copy[fieldId];
      return copy;
    });
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const { payload, errors } = validateAndBuildPayload(visibleFields, values);
    if (Object.keys(errors).length > 0) {
      setFieldErrors(errors);
      return;
    }
    setFieldErrors({});
    void onSubmit(payload);
  };

  const buttonText =
    submitLabel ?? (mode === "create" ? "Create" : "Save changes");

  return (
    <form onSubmit={handleSubmit} noValidate className="space-y-4">
      {error && (
        <Alert variant="destructive" role="alert">
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      )}

      {visibleFields.map((field) => {
        const id = field.id ?? "";
        const label = field.label || id;
        const inputId = `party-field-${id}`;
        const errMsg = fieldErrors[id];
        const disabled = submitting || Boolean(field.readOnly);
        const val = values[id];

        if (field.type === "boolean") {
          return (
            <div key={id} className="space-y-1">
              <div className="flex items-center gap-2 min-h-[44px]">
                <input
                  id={inputId}
                  type="checkbox"
                  checked={Boolean(val)}
                  disabled={disabled}
                  onChange={(e) => handleChange(id, e.target.checked)}
                  className="h-4 w-4 rounded border-[#E2E5EA] text-[#2F4BC0]"
                />
                <Label htmlFor={inputId} className="text-sm font-medium text-[#1B1F27]">
                  {label}
                  {field.required && <span className="text-[#B42318] ml-1">*</span>}
                </Label>
              </div>
              {errMsg && (
                <p className="text-xs text-[#B42318]" role="alert">
                  {errMsg}
                </p>
              )}
            </div>
          );
        }

        if (field.type === "select") {
          const activeOptions = (field.options ?? []).filter((opt) => !opt.archived);
          return (
            <div key={id} className="space-y-1.5">
              <Label htmlFor={inputId} className="text-sm font-medium text-[#1B1F27]">
                {label}
                {field.required && <span className="text-[#B42318] ml-1">*</span>}
              </Label>
              <select
                id={inputId}
                value={typeof val === "string" ? val : ""}
                disabled={disabled}
                aria-invalid={Boolean(errMsg)}
                onChange={(e) => handleChange(id, e.target.value)}
                className="w-full min-h-[44px] h-11 rounded-md border border-[#E2E5EA] bg-white px-3 text-sm text-[#1B1F27] disabled:bg-[#F6F7F9]"
              >
                <option value="">Select {label.toLowerCase()}...</option>
                {activeOptions.map((opt) => (
                  <option key={opt.id} value={opt.id ?? ""}>
                    {opt.label ?? opt.id}
                  </option>
                ))}
              </select>
              {errMsg && (
                <p className="text-xs text-[#B42318]" role="alert">
                  {errMsg}
                </p>
              )}
            </div>
          );
        }

        if (field.type === "party_ref" || field.type === "record_ref") {
          const options = refOptions[id] ?? [];
          return (
            <div key={id} className="space-y-1.5">
              <Label htmlFor={inputId} className="text-sm font-medium text-[#1B1F27]">
                {label}
                {field.required && <span className="text-[#B42318] ml-1">*</span>}
              </Label>
              <select
                id={inputId}
                value={typeof val === "string" ? val : ""}
                disabled={disabled}
                aria-invalid={Boolean(errMsg)}
                onChange={(e) => handleChange(id, e.target.value)}
                className="w-full min-h-[44px] h-11 rounded-md border border-[#E2E5EA] bg-white px-3 text-sm text-[#1B1F27] disabled:bg-[#F6F7F9]"
              >
                <option value="">Select {label.toLowerCase()}...</option>
                {options.map((opt) => (
                  <option key={opt.id} value={opt.id}>
                    {opt.label}
                  </option>
                ))}
              </select>
              {errMsg && (
                <p className="text-xs text-[#B42318]" role="alert">
                  {errMsg}
                </p>
              )}
            </div>
          );
        }

        const inputType =
          field.type === "email"
            ? "email"
            : field.type === "phone"
              ? "tel"
              : field.type === "integer"
                ? "number"
                : field.type === "date"
                  ? "date"
                  : "text";

        return (
          <div key={id} className="space-y-1.5">
            <Label htmlFor={inputId} className="text-sm font-medium text-[#1B1F27]">
              {label}
              {field.required && <span className="text-[#B42318] ml-1">*</span>}
            </Label>
            <Input
              id={inputId}
              type={inputType}
              inputMode={field.type === "money" ? "decimal" : undefined}
              placeholder={field.type === "money" ? "0.00" : undefined}
              step={field.type === "integer" ? "1" : undefined}
              value={typeof val === "string" ? val : ""}
              disabled={disabled}
              aria-invalid={Boolean(errMsg)}
              onChange={(e) => handleChange(id, e.target.value)}
              className="min-h-[44px] h-11"
            />
            {errMsg && (
              <p className="text-xs text-[#B42318]" role="alert">
                {errMsg}
              </p>
            )}
          </div>
        );
      })}

      <div className="pt-2">
        <Button
          type="submit"
          disabled={submitting}
          className="min-h-[44px] h-11 bg-[#2F4BC0] hover:bg-[#253ca0] text-white"
        >
          {submitting ? "Saving..." : buttonText}
        </Button>
      </div>
    </form>
  );
}
