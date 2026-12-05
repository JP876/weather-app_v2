import { atom } from "jotai";

import { storageAtom } from "./storage";
import type { TDownloadState } from "./types";
import { isBusy, toErrorMessage } from "./utils";

const IDLE: TDownloadState = { status: "idle" };

export const downloadStateAtom = atom<Record<string, TDownloadState>>({});

// Starts a download and records every state transition the UI cares about.
// Live progress comes from the tracker sync hook, so this
// action only writes the states the tracker can't report after it finishes.
export const startDownloadAtom = atom(
  null,
  async (get, set, { name, url }: { name: string; url: string }) => {
    // Ignore repeated clicks while this model is already in flight.
    const current = (get(downloadStateAtom)[name] ?? IDLE).status;
    if (isBusy(current)) return;

    const setState = (state: TDownloadState) => {
      set(downloadStateAtom, (prev) => ({ ...prev, [name]: state }));
    };

    // Mark as queued before the lock is requested. The sync hook overwrites
    // this with the tracker's own status as soon as the action is registered.
    setState({ status: "queued" });
    const storage = get(storageAtom);

    try {
      const file = await storage.download(name, url, {
        maxRetries: 4,
        baseDelayMs: 1000,
        queueTimeoutMs: 100_000,
      });
      setState({ status: "done", file });
    } catch (error) {
      // An AbortError means the user cancelled, or the tracker cancelled
      // the action (including queue timeouts). Anything else is a failure.
      const aborted = error instanceof DOMException && error.name === "AbortError";
      if (aborted) {
        setState({ status: "cancelled" });
      } else {
        setState({ status: "failed", errorMessage: toErrorMessage(error), error });
      }
    }
  },
);

// Calls the cancel handle for this model. The handle exists only while the
// download is busy, so this does nothing for idle, done, or error models.
export const cancelDownloadAtom = atom(null, (get, set, name: string) => {
  const modelState = get(downloadStateAtom)[name];
  if (!modelState || !modelState?.cancel || !isBusy(modelState.status)) return;

  set(downloadStateAtom, (prev) => ({ ...prev, [name]: { ...prev[name], status: "cancelling" } }));
  modelState.cancel();
});
