import { requestRaw } from "./http";

export async function exportWorkspace(workspaceId: string): Promise<Blob> {
  const res = await requestRaw(
    `/api/workspaces/${encodeURIComponent(workspaceId)}/export`
  );
  return res.blob();
}

export async function deleteWorkspace(workspaceId: string): Promise<void> {
  await requestRaw(`/api/workspaces/${encodeURIComponent(workspaceId)}`, {
    method: "DELETE",
  });
}
