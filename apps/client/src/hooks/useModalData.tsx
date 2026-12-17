import { atom, useAtomValue } from "jotai";
import { useMemo } from "react";

import { modalAtom } from "../atoms";
import type { TModalNames } from "../atoms/types";

function useModalData<T extends Record<string, any>>(name: TModalNames) {
  const modalDataAtom = useMemo(() => {
    return atom((get) => get(modalAtom)[name]?.details as T);
  }, []);
  return useAtomValue<T>(modalDataAtom);
}

export default useModalData;
