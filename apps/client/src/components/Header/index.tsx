import SettingsIcon from "@mui/icons-material/Settings";
import Box from "@mui/material/Box";
import IconButton from "@mui/material/IconButton";
import Stack from "@mui/material/Stack";
import Tooltip from "@mui/material/Tooltip";
import Typography from "@mui/material/Typography";
import { styled, useColorScheme } from "@mui/material/styles";
import { lazy, Suspense, useEffect, useState } from "react";
import { useLocation } from "wouter";

import useModal from "../../hooks/useModal";
import Clock from "../ui/Clock";
import { GlassContainer } from "../ui/styledComps";
import ChatButton from "./Chat/ChatButton";
import ThemeMode from "./ThemeMode";
import { useAtomValue } from "jotai";
import { storageAtom } from "../../atoms/opfs";
import { Badge } from "@mui/material";

const SettingsMain = lazy(() => import("./Settings"));
const ChatMain = lazy(() => import("./Chat"));

const HeaderLogo = () => {
  const [, navigate] = useLocation();
  const { mode } = useColorScheme();

  return (
    <Stack
      direction="row"
      alignItems="center"
      onClick={() => navigate("/")}
      sx={() => ({ cursor: "pointer", gap: 1.4 })}
    >
      <Box
        component="img"
        src={mode === "dark" ? "/light-logo.svg" : "/dark-logo.svg"}
        sx={{
          width: "1.8rem",
          height: "1.8rem",
        }}
      />
      <Typography variant="h5">WeatherSphere</Typography>
    </Stack>
  );
};

const SettingsButton = () => {
  const [downloadingCount, setDownloadingCount] = useState<number>(0);

  const storage = useAtomValue(storageAtom);
  const { openModal } = useModal();

  useEffect(() => {
    const unsub = storage.subscribeActions(
      (actions) => {
        const count = actions.filter(
          (a) => a.operation === "download" && a.status === "running",
        ).length;
        setDownloadingCount(count);
      },
      { operation: ["download"] },
    );
    return unsub;
  }, [storage]);

  return (
    <Tooltip arrow disableInteractive title="Settings">
      <Badge color="primary" badgeContent={downloadingCount} showZero={false}>
        <IconButton size="small" onClick={() => openModal("settings")}>
          <SettingsIcon />
        </IconButton>
      </Badge>
    </Tooltip>
  );
};

const HeaderContainer = styled(GlassContainer)(({ theme }) => ({
  gridRowStart: 1,
  gridColumnStart: 1,
  gridColumnEnd: -1,

  display: "flex",
  alignItems: "center",
  justifyContent: "space-between",
  zIndex: 1,
  width: "100%",
  height: "var(--header-height)",
  borderBottom: `1px solid ${theme.palette.grey[400]}`,
  paddingInline: theme.spacing(4),
}));

const HeaderMain = () => {
  return (
    <HeaderContainer component="header" onlyBottomShadow>
      <HeaderLogo />

      <Stack direction="row" alignItems="center" gap={2}>
        <Clock />
        <ThemeMode />
        <ChatButton />
        <SettingsButton />
      </Stack>

      <Suspense fallback={null}>
        <SettingsMain />
      </Suspense>
      <Suspense fallback={null}>
        <ChatMain />
      </Suspense>
    </HeaderContainer>
  );
};

export default HeaderMain;
