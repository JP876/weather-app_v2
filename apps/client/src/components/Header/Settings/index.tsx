import { useAtomValue, useSetAtom } from "jotai";
import { lazy, useEffect } from "react";

import {
  generalSettingAtom,
  initialCityDescription,
  modalAtom,
  userSettingsAtom,
} from "../../../atoms";
import useCloseSettings from "../../../hooks/useCloseSettings";
import GlassDialogMain from "../../ui/GlassDialogMain";
import ConfirmDialog from "./ConfirmDialog";
import GeneralSettingsMain from "./GeneralSettings";

const ConfirmDelete = lazy(() => import("./Models/ConfirmDelete"));
const ConfirmDownload = lazy(() => import("./Models/ConfirmDownload"));

type SettingsProps = {
  children: React.ReactNode;
};

const SettingsDialog = ({ children }: SettingsProps) => {
  const { open } = useAtomValue(modalAtom)?.["settings"] || {};

  const userSettings = useAtomValue(userSettingsAtom);
  const setGeneralSettings = useSetAtom(generalSettingAtom);

  const [onClose] = useCloseSettings();

  useEffect(() => {
    if (open) {
      // set initial settings
      setGeneralSettings({
        dateFormat: userSettings.dateFormat || "HH:mm:ss dd/MMM/yyyy",
        leftClick: userSettings.leftClick || "add",
        middleClick: userSettings.middleClick || "navigate",
        units: userSettings.units || "metric",
        cityItem: userSettings.cityItem || initialCityDescription,
      });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  return (
    <GlassDialogMain name="settings" title="Settings" onClose={onClose}>
      {children}
    </GlassDialogMain>
  );
};

const SettingsMain = () => {
  return (
    <SettingsDialog>
      <GeneralSettingsMain />

      <ConfirmDialog />
      <ConfirmDelete />
      <ConfirmDownload />
    </SettingsDialog>
  );
};

export default SettingsMain;
