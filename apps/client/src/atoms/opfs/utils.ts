import { LOCK_PREFIX } from "../../utils/OpfsStorage/consts";
import { HttpError } from "../../utils/OpfsStorage/errors";
import type { TDownloadStatus, TFileBlobAtom } from "./types";

export function modelNameFromLabel(label: string): string | undefined {
  const prefix = `${LOCK_PREFIX}models/`;
  if (!label.startsWith(prefix)) return undefined;
  return label.slice(prefix.length);
}

// True while a download is in flight and can be cancelled.
export function isBusy(status: TDownloadStatus): boolean {
  return (
    status === "pending" || status === "queued" || status === "running" || status === "cancelling"
  );
}

// Turns any thrown value into a message the UI can show.
export function toErrorMessage(error: unknown): string {
  if (error instanceof HttpError) return `Server responded with ${error.status}`;
  if (error instanceof Error) return error.message;
  return "Unknown download error";
}

export function patchState<T extends { status: TDownloadStatus }>(
  prev: Record<string, T>,
  key: string,
  patch: Partial<T>,
): Record<string, T> {
  return { ...prev, [key]: { ...(prev[key] ?? { status: "idle" }), ...patch } as T };
}

export function removeBlob(prev: TFileBlobAtom[], lockKey: string): TFileBlobAtom[] {
  return prev.filter((value) => value.lockKey !== lockKey);
}

export function parseFileLabel(label: string): { folder: string; name: string } {
  const path = label.replace(/^opfs:/, "");
  const index = path.lastIndexOf("/");
  return index === -1
    ? { folder: "", name: path }
    : { folder: path.slice(0, index), name: path.slice(index + 1) };
}
