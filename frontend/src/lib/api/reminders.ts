import type { components } from "./schema";
import type { PartyRecord } from "./parties";
import { requestJson } from "./http";

export type ReminderPreviewItem =
  components["schemas"]["ReminderPreviewItem"] & {
    ruleId: string;
    partyId: string;
    partyDisplayName: string;
    messageKey: string;
    scheduledFor: string;
    recipientKind: string;
  };

export type ReminderPreviewResponse = Omit<
  components["schemas"]["ReminderPreviewResponse"],
  "items"
> & {
  remindersEnabled: boolean;
  blockedByBacklog: boolean;
  capReached: boolean;
  scanLimitReached: boolean;
  items: ReminderPreviewItem[];
};

export type ReminderEventItem =
  components["schemas"]["ReminderEventResponse"] & {
    id: string;
    partyId: string;
    ruleId: string;
    recipientKind: string;
    scheduledFor: string;
    status: string;
    messageKey: string;
  };

export type ReminderOptInResponse =
  components["schemas"]["ReminderOptInResponse"] & {
    remindersEnabled: boolean;
  };

export interface ListReminderEventsParams {
  partyId?: string;
  status?: string;
  page?: number;
  size?: number;
}

export async function getReminderPreview(
  workspaceId: string,
  appId: string
): Promise<ReminderPreviewResponse> {
  return requestJson<ReminderPreviewResponse>(
    `/api/workspaces/${encodeURIComponent(workspaceId)}/apps/${encodeURIComponent(appId)}/reminders/preview`
  );
}

export async function listReminderEvents(
  workspaceId: string,
  appId: string,
  params?: ListReminderEventsParams
): Promise<ReminderEventItem[]> {
  const search = new URLSearchParams();
  if (params?.partyId) search.set("partyId", params.partyId);
  if (params?.status) search.set("status", params.status);
  if (params?.page !== undefined) search.set("page", String(params.page));
  if (params?.size !== undefined) search.set("size", String(params.size));
  const qs = search.toString();
  const query = qs ? `?${qs}` : "";

  return requestJson<ReminderEventItem[]>(
    `/api/workspaces/${encodeURIComponent(workspaceId)}/apps/${encodeURIComponent(appId)}/reminder-events${query}`
  );
}

export async function pausePartyReminders(
  workspaceId: string,
  appId: string,
  partyId: string,
  expectedVersion: number
): Promise<PartyRecord> {
  return requestJson<PartyRecord>(
    `/api/workspaces/${encodeURIComponent(workspaceId)}/apps/${encodeURIComponent(appId)}/parties/${encodeURIComponent(partyId)}/reminders/pause`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ expectedVersion }),
    }
  );
}

export async function resumePartyReminders(
  workspaceId: string,
  appId: string,
  partyId: string,
  expectedVersion: number
): Promise<PartyRecord> {
  return requestJson<PartyRecord>(
    `/api/workspaces/${encodeURIComponent(workspaceId)}/apps/${encodeURIComponent(appId)}/parties/${encodeURIComponent(partyId)}/reminders/resume`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ expectedVersion }),
    }
  );
}

export async function enableAppReminders(
  workspaceId: string,
  appId: string
): Promise<ReminderOptInResponse> {
  return requestJson<ReminderOptInResponse>(
    `/api/workspaces/${encodeURIComponent(workspaceId)}/apps/${encodeURIComponent(appId)}/reminders/enable`,
    {
      method: "POST",
    }
  );
}

export async function disableAppReminders(
  workspaceId: string,
  appId: string
): Promise<ReminderOptInResponse> {
  return requestJson<ReminderOptInResponse>(
    `/api/workspaces/${encodeURIComponent(workspaceId)}/apps/${encodeURIComponent(appId)}/reminders/disable`,
    {
      method: "POST",
    }
  );
}
