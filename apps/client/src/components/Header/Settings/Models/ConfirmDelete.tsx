import CloseIcon from "@mui/icons-material/Close";
import DeleteIcon from "@mui/icons-material/Delete";
import { Button, Stack, Typography } from "@mui/material";
import { useAtomValue, useSetAtom } from "jotai";

import { useState } from "react";
import { activeModelAtom, updateActiveModelAtom } from "../../../../atoms";
import { deleteFileAtom } from "../../../../atoms/opfs/delete";
import useModal from "../../../../hooks/useModal";
import useModalData from "../../../../hooks/useModalData";
import GlassDialogMain from "../../../ui/GlassDialogMain";

const ConfirmDeleteContent = () => {
  const deleteFile = useSetAtom(deleteFileAtom);
  const updateActiveModel = useSetAtom(updateActiveModelAtom);

  const [loading, setLoading] = useState(false);

  const data = useModalData<{ fullName?: string }>("deleteModel");
  const { closeModal } = useModal();

  const isActive = useAtomValue(activeModelAtom)?.fullName === data?.fullName;

  const handleDeleteModel = async () => {
    if (!data.fullName) {
      console.warn(`Model name not found:${data?.fullName}`);
      return;
    }
    setLoading(true);

    await deleteFile({ fileName: data.fullName });
    if (isActive) updateActiveModel(null);

    setLoading(false);
    setTimeout(() => closeModal("deleteModel"), 100);
  };

  return (
    <Stack sx={{ gap: 4 }}>
      <Typography sx={{ textWrap: "pretty" }}>
        This frees up about 2.01 GB on this device and removes the model from storage. You can
        download it again later. Until then, you won't be able to chat with it.
      </Typography>
      <Stack
        sx={{ flexDirection: "row", alignItems: "center", justifyContent: "flex-end", gap: 2 }}
      >
        <Button
          size="small"
          variant="outlined"
          color="error"
          loading={loading}
          startIcon={<DeleteIcon />}
          onClick={handleDeleteModel}
        >
          Delete
        </Button>
        <Button
          size="small"
          variant="outlined"
          onClick={() => closeModal("deleteModel")}
          startIcon={<CloseIcon />}
        >
          Cancel
        </Button>
      </Stack>
    </Stack>
  );
};

const ConfirmDelete = () => {
  return (
    <GlassDialogMain name="deleteModel" title="Delete model?" minWidth="32rem">
      <ConfirmDeleteContent />
    </GlassDialogMain>
  );
};

export default ConfirmDelete;
