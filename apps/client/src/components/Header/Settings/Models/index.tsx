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
import { memo, useMemo } from "react";

import { activeModelAtom, updateActiveModelAtom } from "../../../../atoms";
import { fileExistsAtom, fileStateAtom, storageAtom } from "../../../../atoms/opfs";
import { cancelDownloadAtom } from "../../../../atoms/opfs/download";
import type { TOpfsFileStatus } from "../../../../atoms/opfs/types";
import { isBusy } from "../../../../atoms/opfs/utils";
import { MODEL_OPTIONS } from "../../../../consts";
import useModal from "../../../../hooks/useModal";
import type { TModelOption } from "../../../../types";
import { fileLockName } from "../../../../utils/OpfsStorage/utils";

type TModelSwitchProps = {
  fullName: string;
  exists: boolean;
};

const ModelSwitch = memo(({ fullName, exists }: TModelSwitchProps) => {
  const updateActiveModel = useSetAtom(updateActiveModelAtom);
  const isActive = useAtomValue(activeModelAtom)?.fullName === fullName;

  const getSwitchTooltipTitle = () => {
    if (!exists) {
      return "Download this model first to use it for chat";
    }
    return isActive ? "In use" : "Use this model for chat";
  };

  const handleChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    const isChecked = event.target.checked;
    updateActiveModel(isChecked ? { fullName } : null);
  };

  return (
    <Tooltip arrow disableInteractive title={getSwitchTooltipTitle()}>
      <span>
        <Switch size="small" checked={!!isActive} disabled={!exists} onChange={handleChange} />
      </span>
    </Tooltip>
  );
});

type TModelDownloadProgressProps = {
  fullName: string;
  name: string;
};

const ModelDownloadProgress = memo(({ fullName, name }: TModelDownloadProgressProps) => {
  const renderProgress = (modelState: TOpfsFileStatus) => {
    const percent = modelState?.progress?.total
      ? Math.round((modelState?.progress.loaded / modelState?.progress.total) * 100)
      : undefined;

    return (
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
    );
  };

  return <ModelStateContainer fullName={fullName}>{renderProgress}</ModelStateContainer>;
});

type TModelStateContainerProps = {
  fullName: string;
  children: (modelState: TOpfsFileStatus) => React.ReactNode;
};

const ModelStateContainer = ({ fullName, children }: TModelStateContainerProps) => {
  const modelStateAtom = useMemo(() => {
    return atom((get) => {
      const storage = get(storageAtom);
      const key = fileLockName(storage.directoryName, fullName);
      return get(fileStateAtom)[key];
    });
  }, [fullName]);
  const modelState = useAtomValue(modelStateAtom);

  return children(modelState);
};

type TDownloadModelButtonProps = {
  exists: boolean;
} & TModelOption;

const DownloadModelButton = ({ fullName, exists, url, size, name }: TDownloadModelButtonProps) => {
  const cancel = useSetAtom(cancelDownloadAtom);
  const { openModal } = useModal();

  const handleCancel = () => {
    cancel({ fileName: fullName });
  };

  const handleClick = () => {
    openModal("downloadModel", { fullName, url, size, name });
  };

  return (
    <ModelStateContainer fullName={fullName}>
      {(modelState) => {
        const busy = isBusy(modelState?.status);

        if (busy) {
          return (
            <Tooltip arrow disableInteractive title="Cancel">
              <IconButton size="small" onClick={handleCancel}>
                <CancelIcon />
              </IconButton>
            </Tooltip>
          );
        }
        return (
          <Tooltip arrow disableInteractive title={exists ? "" : "Download model"}>
            <span>
              <IconButton size="small" disabled={exists} onClick={handleClick}>
                <DownloadIcon />
              </IconButton>
            </span>
          </Tooltip>
        );
      }}
    </ModelStateContainer>
  );
};

type TDeleteModelButtonProps = {
  exists: boolean;
  fullName: string;
};

const DeleteModelButton = ({ exists, fullName }: TDeleteModelButtonProps) => {
  const { openModal } = useModal();

  const handleClick = () => {
    openModal("deleteModel", { fullName });
  };

  return (
    <Tooltip arrow disableInteractive title={exists ? "Delete model" : ""}>
      <span>
        <IconButton size="small" color="error" disabled={!exists} onClick={handleClick}>
          <DeleteIcon />
        </IconButton>
      </span>
    </Tooltip>
  );
};

const ModelListItem = ({ name, fullName, url, size }: TModelOption) => {
  const existsAtom = useMemo(() => {
    return atom((get) => get(fileExistsAtom)[fullName]);
  }, [fullName]);

  const exists = useAtomValue(existsAtom);

  return (
    <ListItem
      disableGutters
      sx={(theme) => ({
        display: "flex",
        flexDirection: "column",
        gap: theme.spacing(1),
        border: `1px solid ${theme.palette.divider}`,
        paddingInline: theme.spacing(2),
      })}
    >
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
          <ModelSwitch exists={exists} fullName={fullName} />
          <DownloadModelButton
            exists={exists}
            fullName={fullName}
            name={name}
            url={url}
            size={size}
          />
          <DeleteModelButton exists={exists} fullName={fullName} />
        </Stack>
      </Stack>
      <ModelDownloadProgress fullName={fullName} name={name} />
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
        remove downloaded model anytime to free up storage.
      </Typography>

      <List dense sx={{ display: "flex", flexDirection: "column", gap: 1 }}>
        {MODEL_OPTIONS.map((model) => (
          <ModelListItem key={model.name} {...model} />
        ))}
      </List>
    </Stack>
  );
};

export default memo(ModelsManager);
