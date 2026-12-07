import { atom } from "jotai";

import { fileBlobAtom, fileStateAtom, storageAtom } from ".";
import type { TDownloadOptions } from "../../utils/OpfsStorage/types";
import { fileLockName, normalizePath } from "../../utils/OpfsStorage/utils";
import { refreshFileAtom } from "./read";
import type { TOpfsFileStatus } from "./types";
import { isBusy, patchState, removeBlob } from "./utils";

const IDLE: TOpfsFileStatus = { status: "idle" };

// Starts a download and records every state transition the UI cares about.
// Live progress comes from the tracker sync hook, so this
// action only writes the states the tracker can't report after it finishes.
type TDownloadAtomOptions = {
  fileName: string;
  url: string;
  options?: TDownloadOptions;
};

export const startDownloadAtom = atom(
  null,
  async (get, set, { fileName, url, options }: TDownloadAtomOptions) => {
    // Ignore repeated clicks while this model is already in flight.
    const current = (get(fileStateAtom)[fileName] ?? IDLE).status;
    if (isBusy(current)) return;

    const storage = get(storageAtom);
    const folder = normalizePath(options?.folder ?? storage.directoryName);
    const key = fileLockName(folder, fileName);

    set(fileBlobAtom, (prev) => removeBlob(prev, key));
    // Mark as queued before the lock is requested. The sync hook overwrites
    // this with the tracker's own status as soon as the action is registered.
    set(fileStateAtom, (prev) =>
      patchState(prev, key, {
        status: "pending",
        progress: undefined,
        error: undefined,
        errorMessage: undefined,
      }),
    );

    try {
      await storage.download(fileName, url, {
        maxRetries: 4,
        baseDelayMs: 1000,
        queueTimeoutMs: 100_000,
        ...options,
      });
      set(refreshFileAtom, { fileName, folder });
    } catch (error) {
      // The sync hook records cancelled or failed from the tracker.
    }
  },
);

type TCancelDownloadValue = {
  fileName: string;
  folder?: string;
};
// Calls the cancel handle for this model. The handle exists only while the
// download is busy, so this does nothing for idle, done, or error models.
export const cancelDownloadAtom = atom(
  null,
  (get, set, { fileName, folder }: TCancelDownloadValue) => {
    const _folder = folder ?? get(storageAtom).directoryName;
    const key = fileLockName(_folder, fileName);
    const state = get(fileStateAtom)[key];

    if (!state?.cancel) return;

    set(fileStateAtom, (prev) => patchState(prev, key, { status: "cancelling" }));
    state.cancel();
  },
);
