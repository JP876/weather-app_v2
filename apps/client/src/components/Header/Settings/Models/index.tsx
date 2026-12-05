import CancelIcon from "@mui/icons-material/Cancel";
import DownloadIcon from "@mui/icons-material/Download";
import {
  Divider,
  IconButton,
  List,
  ListItem,
  ListItemText,
  Stack,
  Typography,
} from "@mui/material";
import { useAtomValue, useSetAtom } from "jotai";

import {
  cancelDownloadAtom,
  fileStateAtom,
  startDownloadAtom,
} from "../../../../atoms/opfs/download";
import { isBusy } from "../../../../atoms/opfs/utils";

type TModelOption = {
  name: string;
  description?: string;
  url: string;
};

const modelsOptions: TModelOption[] = [
  {
    name: "gemma-4-E2B-it-litert-lm",
    url: "https://huggingface.co/litert-community/gemma-4-E2B-it-litert-lm/resolve/main/gemma-4-E2B-it-gpu.litertlm",
  },
  {
    name: "OLMo-2-1B-Instruct",
    url: "https://huggingface.co/litert-community/OLMo-2-1B-Instruct/resolve/web/OLMo-2-1B-Instruct_q4_block32_ekv4096.litertlm",
  },
];

const ModelListItem = ({ name, url }: TModelOption) => {
  const modelState = useAtomValue(fileStateAtom)?.[name];
  const download = useSetAtom(startDownloadAtom);
  const cancel = useSetAtom(cancelDownloadAtom);

  const busy = isBusy(modelState?.status);
  /* const percent = modelState?.progress?.total
    ? Math.round((modelState?.progress.loaded / modelState?.progress.total) * 100)
    : undefined; */

  return (
    <ListItem
      secondaryAction={
        <Stack sx={{ gap: 2, flexDirection: "row", alignItems: "center" }}>
          <IconButton
            edge="end"
            aria-label="download"
            loading={!!busy}
            onClick={() => download({ name, url })}
          >
            <DownloadIcon />
          </IconButton>
          <IconButton
            edge="end"
            aria-label="download"
            disabled={!busy}
            onClick={() => cancel(name)}
          >
            <CancelIcon />
          </IconButton>
        </Stack>
      }
    >
      <ListItemText primary={name} />
    </ListItem>
  );
};

const ModelsManager = () => {
  return (
    <Stack>
      <Divider sx={{ mb: 2 }}>
        <Typography variant="subtitle1" sx={{ minWidth: "8rem" }}>
          AI Models
        </Typography>
      </Divider>

      <List dense>
        {modelsOptions.map((model) => (
          <ModelListItem key={model.name} {...model} />
        ))}
      </List>
    </Stack>
  );
};

export default ModelsManager;
