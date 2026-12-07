import { atom } from "jotai";

import { fileBlobAtom, fileStateAtom, folderDeleteStateAtom, storageAtom } from ".";
import { normalizePath } from "../../utils/OpfsStorage/utils";
import { refreshFolderAtom } from "./read";
import type { TFolderDeleteState, TOpfsFileStatus } from "./types";
import { patchState, removeBlob } from "./utils";

export const clearFolderAtom = atom(null, async (get, set, folder?: string) => {
  const storage = get(storageAtom);
  const target = normalizePath(folder ?? storage.directoryName);

  try {
    await storage.clearFolder(target);
  } finally {
    // Reconcile whether the clear finished, failed, or was cancelled.
    await set(refreshFolderAtom);
  }
});

// Keyed by normalized folder path.

export const deleteFolderAtom = atom(null, async (get, set, folder: string): Promise<boolean> => {
  const storage = get(storageAtom);
  const key = normalizePath(folder);

  const update = (patch: Partial<TFolderDeleteState>) =>
    set(folderDeleteStateAtom, (prev) => ({
      ...prev,
      [key]: { ...prev[key], ...patch },
    }));

  update({ status: "pending", actionId: undefined, errorMessage: undefined });

  try {
    const deleted = await storage.deleteFolder(folder, {
      onCreated: (actionId) => update({ status: "queued", actionId }),
    });
    update({ status: "done", actionId: undefined });
    return deleted;
  } catch (error) {
    const cancelled = error instanceof DOMException && error.name === "AbortError";
    update({
      status: cancelled ? "cancelled" : "failed",
      actionId: undefined,
      errorMessage: cancelled ? undefined : (error as Error).message,
    });
    return false;
  } finally {
    // Reconcile fileStateAtom and fileBlobAtom with what is actually on disk.
    set(refreshFolderAtom);
  }
});

export const cancelDeleteFolderAtom = atom(null, (get, set, folder: string) => {
  const storage = get(storageAtom);
  const key = normalizePath(folder);
  const actionId = get(folderDeleteStateAtom)[key]?.actionId;
  if (!actionId) return;

  set(folderDeleteStateAtom, (prev) => ({
    ...prev,
    [key]: { ...prev[key], status: "cancelling" },
  }));
  storage.cancelAction(actionId);
});

export const deleteFileAtom = atom(
  null,
  async (get, set, value: { fileName: string; folder?: string }): Promise<boolean> => {
    const storage = get(storageAtom);
    const update = (patch: Partial<TOpfsFileStatus>) => {
      set(fileStateAtom, (prev) => patchState(prev, value.fileName, patch));
    };

    update({ status: "pending", error: undefined, errorMessage: undefined, progress: undefined });

    try {
      await storage.deleteFile(value.fileName, value.folder, {
        onCreated: (actionId) => {
          update({
            status: "queued",
            cancel: () => {
              update({ status: "cancelling" });
              storage.cancelAction(actionId);
            },
          });
        },
      });

      set(fileBlobAtom, (prev) => removeBlob(prev, value.fileName));
      update({ status: "done", cancel: undefined });
      return true;
    } catch (error) {
      const cancelled = error instanceof DOMException && error.name === "AbortError";
      update({
        status: cancelled ? "cancelled" : "failed",
        cancel: undefined,
        error: cancelled ? undefined : error,
        errorMessage: cancelled ? undefined : (error as Error).message,
      });
      return false;
    } finally {
      set(refreshFolderAtom);
    }
  },
);
