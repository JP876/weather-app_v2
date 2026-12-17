import { getDefaultStore, useSetAtom } from "jotai";
import { useCallback, useMemo } from "react";

import { closeModalAtom, openModalAtom } from "../atoms";
import type { TModalNames } from "../atoms/types";

const useModal = () => {
  const open = useSetAtom(openModalAtom, { store: getDefaultStore() });
  const close = useSetAtom(closeModalAtom, { store: getDefaultStore() });

  const openModal = useCallback((name: TModalNames, data?: Record<string, any>) => {
    if (document.activeElement instanceof HTMLElement) {
      document.activeElement.blur();
    }
    open({ name, details: data });
  }, []);

  const closeModal = useCallback((name: TModalNames) => {
    if (document.activeElement instanceof HTMLElement) {
      document.activeElement.blur();
    }
    close({ name });
  }, []);

  return useMemo(() => ({ openModal, closeModal }), [closeModal, openModal]);
};

export default useModal;
