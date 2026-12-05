import { HttpError } from "../../utils/OpfsStorage/errors";
import { LABEL_PREFIX } from "./consts";
import type { TDownloadStatus } from "./types";

export function modelNameFromLabel(label: string): string | undefined {
  if (!label.startsWith(LABEL_PREFIX)) return undefined;
  return label.slice(LABEL_PREFIX.length);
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
