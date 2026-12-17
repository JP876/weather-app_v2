import CloseIcon from "@mui/icons-material/Close";
import SaveIcon from "@mui/icons-material/Save";
import Button from "@mui/material/Button";
import Stack from "@mui/material/Stack";
import Typography from "@mui/material/Typography";

import useDelay from "../../../../hooks/useDelay";
import useModal from "../../../../hooks/useModal";
import useSaveSettings from "../../../../hooks/useSaveSettings";
import useSnackbar from "../../../../hooks/useSnackbar";
import GlassDialogMain from "../../../ui/GlassDialogMain";

const ConfirmDialog = () => {
  const { closeModal } = useModal();

  const { loading, start } = useDelay();

  const { openSnackbar } = useSnackbar();
  const [saveSettings] = useSaveSettings();

  const handleClose = (reason?: "backdropClick" | "escapeKeyDown" | "buttonClick") => {
    if (reason === "backdropClick") return;
    closeModal("closeSettings");
    setTimeout(() => closeModal("settings"), 200);
  };

  const handleSaveSettings = async () => {
    await start();
    saveSettings();
    setTimeout(() => {
      openSnackbar({ message: "Done! Your settings are updated" });
      handleClose();
    }, 100);
  };

  return (
    <GlassDialogMain
      name="closeSettings"
      title="Settings"
      minWidth="36rem"
      onClose={(_, reason) => handleClose(reason)}
    >
      <Typography>
        You have unsaved changes that will be lost if you close. Do you want to save changes?
      </Typography>
      <Stack direction="row" justifyContent="flex-end" alignItems="center" gap={2}>
        <Button
          startIcon={<SaveIcon fontSize="small" />}
          size="small"
          variant="contained"
          loading={loading}
          onClick={handleSaveSettings}
        >
          Save
        </Button>
        <Button
          startIcon={<CloseIcon fontSize="small" />}
          size="small"
          variant="outlined"
          onClick={() => handleClose()}
        >
          Don't Save
        </Button>
      </Stack>
    </GlassDialogMain>
  );
};

export default ConfirmDialog;
