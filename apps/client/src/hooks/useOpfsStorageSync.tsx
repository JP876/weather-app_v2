import { useAtomValue, useSetAtom } from "jotai";
import { useEffect } from "react";

import { fileStateAtom } from "../atoms/opfs/download";
import { storageAtom } from "../atoms/opfs/storage";
import { modelNameFromLabel } from "../atoms/opfs/utils";

const useOpfsStorageSync = () => {
  const storage = useAtomValue(storageAtom);
  const setFileState = useSetAtom(fileStateAtom);

  useEffect(() => {
    // subscribeActions calls the listener right away with the current snapshot,
    // then on every change. It returns an unsubscribe function for cleanup.
    const unsubscribe = storage.subscribeActions((actions) => {
      setFileState((prev) => {
        const next = { ...prev };
        for (const action of actions) {
          const name = modelNameFromLabel(action.label);
          if (!name) continue;

          next[name] = {
            ...prev[name],
            status: prev[name]?.status === "cancelling" ? "cancelling" : action.status,
            progress: action.progress,
            cancel: action.cancel,
          };
        }
        return next;
      });
    });
    return unsubscribe;
  }, []);

  return null;
};

export default useOpfsStorageSync;
