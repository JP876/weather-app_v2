import SettingsIcon from "@mui/icons-material/Settings";
import ChatIcon from "@mui/icons-material/Chat";
import Box from "@mui/material/Box";
import IconButton from "@mui/material/IconButton";
import Stack from "@mui/material/Stack";
import Tooltip from "@mui/material/Tooltip";
import Typography from "@mui/material/Typography";
import { styled, useColorScheme } from "@mui/material/styles";
import { lazy, Suspense } from "react";
import { useLocation } from "wouter";

import useModal from "../../hooks/useModal";
import Clock from "../ui/Clock";
import { GlassContainer } from "../ui/styledComps";
import AiTest from "./AiTest";
import ThemeMode from "./ThemeMode";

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
  const { openModal } = useModal();

  return (
    <HeaderContainer component="header" onlyBottomShadow>
      <HeaderLogo />

      <AiTest />

      <Stack direction="row" alignItems="center" gap={2}>
        <Clock />
        <ThemeMode />
        <Tooltip arrow disableInteractive title="Chat">
          <IconButton size="small" onClick={() => openModal("chat")}>
            <ChatIcon />
          </IconButton>
        </Tooltip>
        <Tooltip arrow disableInteractive title="Settings">
          <IconButton size="small" onClick={() => openModal("settings")}>
            <SettingsIcon />
          </IconButton>
        </Tooltip>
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
