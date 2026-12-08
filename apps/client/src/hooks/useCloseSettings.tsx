import { getDefaultStore, useSetAtom } from "jotai";
import { useCallback } from "react";

import { generalSettingAtom, openConfirmSettingsAtom, userSettingsAtom } from "../atoms";
import compareObjects from "../utils/compareObjects";
import useModal from "./useModal";

const useCloseSettings = () => {
  const setOpenConfirm = useSetAtom(openConfirmSettingsAtom);
  const { closeModal } = useModal();

  const onClose = useCallback(() => {
    const userSettings = getDefaultStore().get(userSettingsAtom);
    const generalSettings = getDefaultStore().get(generalSettingAtom);

    const userSettingsCopy = { ...userSettings };
    delete userSettingsCopy.daily;
    delete userSettingsCopy.hourly;

    if (compareObjects(userSettingsCopy, generalSettings)) {
      closeModal("settings");
    } else {
      setOpenConfirm(true);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return [onClose] as const;
};

export default useCloseSettings;
