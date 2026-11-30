import { styled } from "@mui/material/styles";
import { GlassContainer } from "../../ui/styledComps";

export const FooterContainer = styled(GlassContainer)(({ theme }) => ({
  display: "flex",
  alignItems: "center",
  justifyContent: "space-between",
  width: "100%",
  height: "var(--footer-height)",
  borderTop: `1px solid ${theme.palette.grey[400]}`,
  paddingInline: theme.spacing(4),

  gridRowStart: 3,
  gridColumnStart: 1,
  gridColumnEnd: -1,
}));
