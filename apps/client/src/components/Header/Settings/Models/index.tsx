import CancelIcon from "@mui/icons-material/Cancel";
import DeleteForeverIcon from "@mui/icons-material/DeleteForever";
import DownloadIcon from "@mui/icons-material/Download";
import DeleteIcon from "@mui/icons-material/Delete";
import {
  Button,
  CircularProgress,
  Divider,
  IconButton,
  List,
  ListItem,
  ListItemText,
  Stack,
  Typography,
} from "@mui/material";
import { atom, useAtomValue, useSetAtom } from "jotai";
import { useMemo } from "react";

import { fileExistsAtom, fileStateAtom, storageAtom } from "../../../../atoms/opfs";
import { clearFolderAtom, deleteFileAtom } from "../../../../atoms/opfs/delete";
import { cancelDownloadAtom, startDownloadAtom } from "../../../../atoms/opfs/download";
import { isBusy } from "../../../../atoms/opfs/utils";
import { fileLockName } from "../../../../utils/OpfsStorage/utils";

type TModelOption = {
  name: string;
  url: string;
  size: string;
};

const modelsOptions: TModelOption[] = [
  {
    name: "gemma-4-E4B-it-web.litertlm",
    url: "https://huggingface.co/litert-community/gemma-4-E4B-it-litert-lm/resolve/main/gemma-4-E4B-it-web.litertlm",
    size: "2.97 GB",
  },
  {
    name: "gemma-4-E2B-it-web.litertlm",
    url: "https://huggingface.co/litert-community/gemma-4-E2B-it-litert-lm/resolve/main/gemma-4-E2B-it-web.litertlm",
    size: "2.01 GB",
  },
];

const ModelListItem = ({ name, url }: TModelOption) => {
  const modelStateAtom = useMemo(() => {
    return atom((get) => {
      const storage = get(storageAtom);
      const key = fileLockName(storage.directoryName, name);
      return get(fileStateAtom)[key];
    });
  }, [name]);

  const modelState = useAtomValue(modelStateAtom);
  const exists = useAtomValue(fileExistsAtom)[name];

  const download = useSetAtom(startDownloadAtom);
  const cancel = useSetAtom(cancelDownloadAtom);
  const deleteFile = useSetAtom(deleteFileAtom);

  const busy = isBusy(modelState?.status);
  const percent = modelState?.progress?.total
    ? Math.round((modelState?.progress.loaded / modelState?.progress.total) * 100)
    : undefined;

  return (
    <ListItem
      secondaryAction={
        <Stack sx={{ gap: 1, flexDirection: "row", alignItems: "center" }}>
          <IconButton
            edge="end"
            aria-label="download model"
            size="small"
            disabled={exists}
            loading={!!busy}
            loadingIndicator={
              <CircularProgress
                color="primary"
                size={16}
                variant="determinate"
                value={percent}
                enableTrackSlot
              />
            }
            onClick={() => download({ fileName: name, url })}
          >
            <DownloadIcon />
          </IconButton>
          <IconButton
            edge="end"
            aria-label="cancel download"
            size="small"
            disabled={!busy}
            onClick={() => cancel({ fileName: name })}
          >
            <CancelIcon />
          </IconButton>
          <IconButton
            edge="end"
            aria-label="delete model"
            color="error"
            size="small"
            disabled={!exists}
            onClick={() => deleteFile({ fileName: name })}
          >
            <DeleteIcon />
          </IconButton>
        </Stack>
      }
    >
      <ListItemText primary={name} />
    </ListItem>
  );
};

const ModelsManager = () => {
  const clearFolder = useSetAtom(clearFolderAtom);

  const handleClearFolder = async () => {
    await clearFolder();
  };

  return (
    <Stack mt={2}>
      <Divider sx={{ mb: 1 }}>
        <Typography variant="subtitle1" sx={{ minWidth: "8rem" }}>
          AI Models
        </Typography>
      </Divider>

      <Stack sx={{ flexDirection: "row", alignItems: "center", gap: 2 }}>
        <Button
          startIcon={<DeleteForeverIcon />}
          size="small"
          variant="outlined"
          color="error"
          onClick={handleClearFolder}
        >
          Delete all
        </Button>
      </Stack>

      <List dense>
        {modelsOptions.map((model) => (
          <ModelListItem key={model.name} {...model} />
        ))}
      </List>
    </Stack>
  );
};

export default ModelsManager;
