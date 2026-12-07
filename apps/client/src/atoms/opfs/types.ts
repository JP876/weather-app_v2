/**
 * idle      No download has been requested for this model.
 * pending   start was called; the tracker hasn't reported the action yet.
 * queued    The tracker is waiting for the exclusive lock.
 * running   The lock is granted and bytes are being written.
 * done      The file was saved. `file` is set.
 * cancelled The user cancelled, or the tracker cancelled (including timeouts).
 * failed    The download failed after all retries. `errorMessage` is set.
 * cancelling  
 */
export type TDownloadStatus =
  "idle" | "pending" | "queued" | "running" | "done" | "cancelled" | "failed" | "cancelling";

export type TOpfsFileStatus = {
  status: TDownloadStatus;
  progress?: { loaded: number; total?: number };
  // Present only while the download is queued or running.
  cancel?: () => void;
  error?: unknown;
  errorMessage?: string;
};

export type TFolderDeleteState = {
  status: TDownloadStatus;
  actionId?: string;
  errorMessage?: string;
};

export type TFileBlobAtom = { file: File; lockKey: string; fileName: string };
