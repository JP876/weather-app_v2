import { useAtomValue, useSetAtom } from "jotai";
import { useEffect } from "react";

import { fileExistsAtom, fileStateAtom, storageAtom } from "../atoms/opfs";
import { parseFileLabel, patchState } from "../atoms/opfs/utils";
import { refreshFolderAtom } from "../atoms/opfs/read";

const useOpfsStorageSync = () => {
  const storage = useAtomValue(storageAtom);

  const setFileState = useSetAtom(fileStateAtom);
  const refresh = useSetAtom(refreshFolderAtom);
  const setFileExists = useSetAtom(fileExistsAtom);

  useEffect(() => {
    if (storage) refresh();
  }, [storage]);

  useEffect(() => {
    const handled = new Set<string>();

    const unsubscribeActions = storage.subscribeActions(
      (actions) => {
        if (actions.some((a) => a.operation === "download")) {
          setFileState((prev) => {
            let next = prev;

            for (const action of actions) {
              const current = next[action.label]?.status;
              const isActive = action.status === "queued" || action.status === "running";
              const keepCancelling = current === "cancelling" && isActive;

              next = patchState(next, action.label, {
                status: keepCancelling ? "cancelling" : action.status,
                progress: action.progress,
                cancel: isActive ? action.cancel : undefined,
              });
            }

            return next;
          });
        }

        for (const action of actions) {
          const isTerminal =
            action.status === "done" || action.status === "cancelled" || action.status === "failed";
          if (!isTerminal || handled.has(action.id)) continue;
          handled.add(action.id);

          const { folder, name } = parseFileLabel(action.label);
          storage
            .exists(name, folder)
            .then((exists) => setFileExists((prev) => ({ ...prev, [name]: exists })))
            .catch(() => {
              // Keep the previous value; the next operation re-checks.
            });
        }
      },
      { operation: ["download", "deleteFile"] },
    );

    return unsubscribeActions;
  }, [storage]);

  return null;
};

export default useOpfsStorageSync;
