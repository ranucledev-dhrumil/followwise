import type { FormsResponse } from "@/lib/api";

export interface AppNavItem {
  id: string;
  screen: string;
  label: string;
  href: string;
}

export const DEFAULT_IMPLEMENTED_SCREENS: ReadonlySet<string> = new Set([
  "dashboard",
  "people",
  "charges",
  "documents",
  "reminders",
  "settings",
]);

export function buildAppNavItems(
  forms: Pick<FormsResponse, "partyTypes"> & {
    chargeSchedules?: FormsResponse["chargeSchedules"];
    checklists?: FormsResponse["checklists"];
    ledgerMode?: FormsResponse["ledgerMode"];
  },
  workspaceId: string,
  appId: string,
  implementedScreens: ReadonlySet<string> = DEFAULT_IMPLEMENTED_SCREENS
): AppNavItem[] {
  const resolvedLedgerMode =
    forms.ledgerMode ??
    ((forms.chargeSchedules ?? []).length > 0 ? "charges" : "hidden");

  const candidates: AppNavItem[] = [
    {
      id: "dashboard",
      screen: "dashboard",
      label: "Dashboard",
      href: `/app/w/${workspaceId}/apps/${appId}`,
    },
    ...(forms.partyTypes ?? []).map((pt) => ({
      id: `people:${pt.id}`,
      screen: "people",
      label: pt.label ?? pt.id ?? "",
      href: `/app/w/${workspaceId}/apps/${appId}/parties/${pt.id}`,
    })),
    ...(resolvedLedgerMode !== "hidden"
      ? [
          {
            id: "charges",
            screen: "charges",
            label: resolvedLedgerMode === "payroll" ? "Payroll" : "Charges",
            href: `/app/w/${workspaceId}/apps/${appId}/charges`,
          },
        ]
      : []),
    ...((forms.checklists ?? []).length > 0
      ? [
          {
            id: "documents",
            screen: "documents",
            label: "Documents",
            href: `/app/w/${workspaceId}/apps/${appId}/documents`,
          },
        ]
      : []),
    {
      id: "reminders",
      screen: "reminders",
      label: "Reminders",
      href: `/app/w/${workspaceId}/apps/${appId}/reminders`,
    },
    {
      id: "settings",
      screen: "settings",
      label: "Settings",
      href: `/app/w/${workspaceId}/apps/${appId}/settings`,
    },
  ];

  return candidates.filter((item) => implementedScreens.has(item.screen));
}
