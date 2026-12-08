import SaveIcon from "@mui/icons-material/Save";
import { Button } from "@mui/material";

import useDelay from "../../../../hooks/useDelay";
import useModal from "../../../../hooks/useModal";
import useSaveSettings from "../../../../hooks/useSaveSettings";
import useSnackbar from "../../../../hooks/useSnackbar";

const SaveButton = () => {
  const { loading, start } = useDelay();

  const { closeModal } = useModal();

  const { openSnackbar } = useSnackbar();
  const [saveSettings] = useSaveSettings();

  const handleSaveSettings = async () => {
    await start();
    saveSettings();
    setTimeout(() => {
      openSnackbar({ message: "Done! Your settings are updated" });
      closeModal("settings");
    }, 100);
  };

  return (
    <Button
      variant="contained"
      size="small"
      startIcon={<SaveIcon />}
      onClick={handleSaveSettings}
      loading={loading}
    >
      Save
    </Button>
  );
};

export default SaveButton;
