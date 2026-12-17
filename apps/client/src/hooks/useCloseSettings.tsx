import { getDefaultStore } from "jotai";
import { useCallback } from "react";

import { generalSettingAtom, userSettingsAtom } from "../atoms";
import compareObjects from "../utils/compareObjects";
import useModal from "./useModal";

const useCloseSettings = () => {
  const { closeModal, openModal } = useModal();

  const onClose = useCallback(() => {
    const userSettings = getDefaultStore().get(userSettingsAtom);
    const generalSettings = getDefaultStore().get(generalSettingAtom);

    const userSettingsCopy = { ...userSettings };
    delete userSettingsCopy.daily;
    delete userSettingsCopy.hourly;

    if (compareObjects(userSettingsCopy, generalSettings)) {
      closeModal("settings");
    } else {
      openModal("closeSettings");
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return [onClose] as const;
};

export default useCloseSettings;
