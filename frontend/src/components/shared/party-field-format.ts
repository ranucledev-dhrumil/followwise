import type { PartyTypeForm } from "@/lib/api";
import { formatDate, formatMoney } from "@/lib/format";

type FieldForm = NonNullable<PartyTypeForm["fields"]>[number];

export function formatPartyFieldValue(
  value: unknown,
  field: FieldForm | undefined,
  currency: string
): string {
  if (value === undefined || value === null || value === "") {
    return "—";
  }

  if (field?.type === "money" && typeof value === "number") {
    return formatMoney(value, currency);
  }

  if (field?.type === "date" && typeof value === "string") {
    if (/^\d{4}-\d{2}-\d{2}$/.test(value.trim())) {
      return formatDate(value);
    }
    return value;
  }

  if (field?.type === "select" && typeof value === "string") {
    const opt = (field.options ?? []).find((o) => o.id === value);
    return opt?.label ?? value;
  }

  if (field?.type === "boolean") {
    return value ? "Yes" : "No";
  }

  return String(value);
}
