import CloseIcon from "@mui/icons-material/Close";
import SaveIcon from "@mui/icons-material/Save";
import Button from "@mui/material/Button";
import DialogContent from "@mui/material/DialogContent";
import DialogTitle from "@mui/material/DialogTitle";
import Slide, { type SlideProps } from "@mui/material/Slide";
import Stack from "@mui/material/Stack";
import Typography from "@mui/material/Typography";
import { useAtom } from "jotai";
import { forwardRef } from "react";

import { openConfirmSettingsAtom } from "../../../../atoms";
import useDelay from "../../../../hooks/useDelay";
import useModal from "../../../../hooks/useModal";
import useSaveSettings from "../../../../hooks/useSaveSettings";
import useSnackbar from "../../../../hooks/useSnackbar";
import { GlassDialog } from "../../../ui/styledComps";

const SlideTransition = forwardRef((props: SlideProps, ref) => {
  return <Slide direction="down" ref={ref} {...props} />;
});

const ConfirmDialog = () => {
  const [openConfirm, setOpenConfirm] = useAtom(openConfirmSettingsAtom);
  const { closeModal } = useModal();

  const { loading, start } = useDelay();

  const { openSnackbar } = useSnackbar();
  const [saveSettings] = useSaveSettings();

  const handleClose = (reason?: "backdropClick" | "escapeKeyDown") => {
    if (reason === "backdropClick") return;
    setOpenConfirm(false);
    closeModal("settings");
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
    <GlassDialog
      open={openConfirm}
      onClose={(_, reason) => handleClose(reason)}
      minWidth="36rem"
      slots={{ transition: SlideTransition }}
    >
      <Stack direction="row" alignItems="center" justifyContent="space-between">
        <DialogTitle>Settings</DialogTitle>
      </Stack>
      <DialogContent dividers sx={{ display: "flex", flexDirection: "column", gap: 2 }}>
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
      </DialogContent>
    </GlassDialog>
  );
};

export default ConfirmDialog;
