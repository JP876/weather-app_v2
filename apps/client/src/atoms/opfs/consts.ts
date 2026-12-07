import type { TDownloadStatus } from "./types";

export const STORAGE_FOLDER = "models";
// Must match the label built in OpfsStorage.download:
export const LABEL_PREFIX = `download ${STORAGE_FOLDER}/`;
export const ACTIVE_STATUSES = new Set<TDownloadStatus>([
  "pending",
  "queued",
  "running",
  "cancelling",
]);
