import { useAtomValue, useSetAtom } from "jotai";
import { useEffect } from "react";

import { activateModelAtom } from "../atoms";
import { fileExistsAtom, fileStateAtom, storageAtom } from "../atoms/opfs";
import { refreshFolderAtom } from "../atoms/opfs/read";
import { parseFileLabel, patchState } from "../atoms/opfs/utils";
import { MODEL_OPTIONS } from "../consts";
import useSnackbar from "./useSnackbar";

const useOpfsStorageSync = () => {
  const storage = useAtomValue(storageAtom);

  const setFileState = useSetAtom(fileStateAtom);
  const refresh = useSetAtom(refreshFolderAtom);
  const setFileExists = useSetAtom(fileExistsAtom);
  const activateModel = useSetAtom(activateModelAtom);

  const { openSnackbar } = useSnackbar();

  useEffect(() => {
    if (storage) refresh();
  }, [storage]);

  useEffect(() => {
    const unsubscribeActions = storage.subscribeActions(
      (actions) => {
        if (actions.some((a) => a.operation === "download")) {
          setFileState((prev) => {
            let next = prev;

            for (const action of actions) {
              const current = next[action.label]?.status;
              const isActive = action.status === "queued" || action.status === "running";
              const keepCancelling = current === "cancelling" && isActive;
              const isTerminal =
                action.status === "done" ||
                action.status === "cancelled" ||
                action.status === "failed";

              next = patchState(next, action.label, {
                status: keepCancelling ? "cancelling" : action.status,
                progress: isTerminal ? undefined : action.progress,
                cancel: isActive ? action.cancel : undefined,
              });
            }

            return next;
          });
        }

        for (const action of actions) {
          if (action.status === "done") {
            const { name, folder } = parseFileLabel(action.label);
            storage
              .exists(name, folder)
              .then((exists) => {
                const model = MODEL_OPTIONS.find((m) => m.fullName === name);
                setFileExists((prev) => ({ ...prev, [name]: exists }));

                if (action.operation === "download" && exists && model) {
                  activateModel({ fullName: model.fullName });
                  openSnackbar({
                    severity: "success",
                    message: `${model.name} downloaded successfully. You're ready to chat.`,
                    autoHideDuration: null,
                  });
                }
              })
              .catch(() => {});
          }
        }
      },
      { operation: ["download", "deleteFile"] },
    );

    return unsubscribeActions;
  }, [storage]);

  return null;
};

export default useOpfsStorageSync;
