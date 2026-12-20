import CloseIcon from "@mui/icons-material/Close";
import DownloadIcon from "@mui/icons-material/Download";
import { Button, Link, Stack, Typography } from "@mui/material";
import { useSetAtom } from "jotai";
import { startDownloadAtom } from "../../../../atoms/opfs/download";
import useModal from "../../../../hooks/useModal";
import useModalData from "../../../../hooks/useModalData";
import GlassDialogMain from "../../../ui/GlassDialogMain";
import type { TModelOption } from "../../../../types";

const ConfirmDownloadContent = () => {
  const downloadFile = useSetAtom(startDownloadAtom);

  const data = useModalData<TModelOption>("downloadModel");
  const { closeModal } = useModal();

  const handleDownloadModel = async () => {
    if (!data?.fullName || !data?.url) {
      console.warn(`Model data not found: fullname ${data?.fullName} and url ${data?.url}`);
      return;
    }
    downloadFile({ url: data.url, fileName: data.fullName });
    setTimeout(() => closeModal("downloadModel"), 100);
  };

  if (!data) return null;

  return (
    <Stack sx={{ gap: 4 }}>
      <Typography sx={{ textWrap: "pretty" }}>
        The model {data.name} will be downloaded from{" "}
        <Link target="_blank" rel="noopener noreferrer" href={data.visitUrl}>
          huggingface
        </Link>
        . It is {data.size} and will be stored on this device. Chats run locally, and you can remove
        the model anytime from settings.
      </Typography>
      <Stack
        sx={{ flexDirection: "row", alignItems: "center", justifyContent: "flex-end", gap: 2 }}
      >
        <Button
          size="small"
          variant="outlined"
          color="primary"
          startIcon={<DownloadIcon />}
          onClick={handleDownloadModel}
        >
          Download
        </Button>
        <Button
          size="small"
          variant="outlined"
          onClick={() => closeModal("downloadModel")}
          startIcon={<CloseIcon />}
        >
          Cancel
        </Button>
      </Stack>
    </Stack>
  );
};

const ConfirmDownload = () => {
  return (
    <GlassDialogMain name="downloadModel" title="Download model?" minWidth="32rem">
      <ConfirmDownloadContent />
    </GlassDialogMain>
  );
};

export default ConfirmDownload;
