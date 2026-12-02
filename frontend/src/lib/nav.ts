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
]);

export function buildAppNavItems(
  forms: Pick<FormsResponse, "partyTypes"> & {
    chargeSchedules?: FormsResponse["chargeSchedules"];
    checklists?: FormsResponse["checklists"];
  },
  workspaceId: string,
  appId: string,
  implementedScreens: ReadonlySet<string> = DEFAULT_IMPLEMENTED_SCREENS
): AppNavItem[] {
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
    ...((forms.chargeSchedules ?? []).length > 0
      ? [
          {
            id: "charges",
            screen: "charges",
            label: "Charges",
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
  ];

  return candidates.filter((item) => implementedScreens.has(item.screen));
}
