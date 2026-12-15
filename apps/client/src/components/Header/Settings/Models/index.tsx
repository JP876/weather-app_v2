import CancelIcon from "@mui/icons-material/Cancel";
import DeleteIcon from "@mui/icons-material/Delete";
import DownloadIcon from "@mui/icons-material/Download";
import {
  Divider,
  IconButton,
  LinearProgress,
  List,
  ListItem,
  Stack,
  Switch,
  Tooltip,
  Typography,
} from "@mui/material";
import { atom, useAtomValue, useSetAtom } from "jotai";
import { useMemo } from "react";

import { activeModelAtom, updateActiveModelAtom } from "../../../../atoms";
import { fileExistsAtom, fileStateAtom, storageAtom } from "../../../../atoms/opfs";
import { deleteFileAtom } from "../../../../atoms/opfs/delete";
import { cancelDownloadAtom, startDownloadAtom } from "../../../../atoms/opfs/download";
import { isBusy } from "../../../../atoms/opfs/utils";
import { MODEL_OPTIONS } from "../../../../consts";
import type { TModelOption } from "../../../../types";
import { fileLockName } from "../../../../utils/OpfsStorage/utils";

const ModelListItem = ({ name, fullName, url, size }: TModelOption) => {
  const modelStateAtom = useMemo(() => {
    return atom((get) => {
      const storage = get(storageAtom);
      const key = fileLockName(storage.directoryName, fullName);
      return get(fileStateAtom)[key];
    });
  }, [fullName]);

  const modelState = useAtomValue(modelStateAtom);
  const exists = useAtomValue(fileExistsAtom)[fullName];
  const isActive = useAtomValue(activeModelAtom)?.fullName === fullName;

  const download = useSetAtom(startDownloadAtom);
  const cancel = useSetAtom(cancelDownloadAtom);
  const deleteFile = useSetAtom(deleteFileAtom);
  const updateActiveModel = useSetAtom(updateActiveModelAtom);

  const handleDownload = async () => {
    await download({ url: url, fileName: fullName });
  };

  const handleCancel = () => {
    cancel({ fileName: fullName });
  };

  const handleDeleteModel = async () => {
    await deleteFile({ fileName: fullName });
    if (isActive) updateActiveModel(null);
  };

  const getSwitchTooltipTitle = () => {
    if (!exists) {
      return "Download this model first to use it for chat";
    }
    return isActive ? "In use" : "Use this model for chat";
  };

  const busy = isBusy(modelState?.status);
  const percent = modelState?.progress?.total
    ? Math.round((modelState?.progress.loaded / modelState?.progress.total) * 100)
    : undefined;

  return (
    <ListItem disableGutters sx={{ display: "flex", flexDirection: "column", gap: 1 }}>
      <Stack
        sx={{
          width: "100%",
          flexDirection: "row",
          alignItems: "center",
          justifyContent: "space-between",
          "& svg": {
            width: "1.4rem",
            height: "1.4rem",
          },
        }}
      >
        <Stack sx={{ flexDirection: "row", alignItems: "center", gap: 2 }}>
          <Typography variant="body2">{name}</Typography>
          <Typography variant="caption">{size}</Typography>
        </Stack>
        <Stack sx={{ flexDirection: "row", alignItems: "center", gap: 1 }}>
          <Tooltip arrow disableInteractive title={getSwitchTooltipTitle()}>
            <span>
              <Switch
                size="small"
                checked={!!isActive}
                disabled={!exists}
                onChange={(e) => {
                  updateActiveModel(e.target.checked ? { fullName } : null);
                }}
              />
            </span>
          </Tooltip>
          {busy ? (
            <Tooltip arrow disableInteractive title="Cancel">
              <IconButton size="small" onClick={handleCancel}>
                <CancelIcon />
              </IconButton>
            </Tooltip>
          ) : (
            <Tooltip arrow disableInteractive title={exists ? "" : "Download model"}>
              <span>
                <IconButton size="small" disabled={exists} onClick={handleDownload}>
                  <DownloadIcon />
                </IconButton>
              </span>
            </Tooltip>
          )}
          <IconButton size="small" color="error" disabled={!exists} onClick={handleDeleteModel}>
            <DeleteIcon />
          </IconButton>
        </Stack>
      </Stack>

      <Stack
        sx={{
          width: "100%",
          flexDirection: "row",
          alignItems: "center",
          gap: 2,
          display: typeof percent === "number" ? "flex" : "none",
        }}
      >
        <LinearProgress
          sx={() => ({ width: "100%" })}
          variant="determinate"
          value={percent ?? 0}
          aria-label={`Downloading model:${name}. Current percent: ${percent ?? 0}`}
        />
        <Typography variant="caption">{`${percent ?? 0}%`}</Typography>
      </Stack>
    </ListItem>
  );
};

const ModelsManager = () => {
  return (
    <Stack mt={2}>
      <Divider sx={{ mb: 1 }}>
        <Typography variant="subtitle1" sx={{ minWidth: "8rem" }}>
          AI Model
        </Typography>
      </Divider>

      <Typography variant="body2" sx={{ textWrap: "pretty", marginBlockEnd: 1 }}>
        Download a model to start chatting. Your conversations stay on this device, and you can
        remove downloaded models anytime to free up storage.
      </Typography>

      <List dense>
        {MODEL_OPTIONS.map((model) => (
          <ModelListItem key={model.name} {...model} />
        ))}
      </List>
    </Stack>
  );
};

export default ModelsManager;
