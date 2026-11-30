import { styled } from "@mui/material/styles";
import Box, { type BoxProps } from "@mui/material/Box";

import { CONTAINER_PADDING, NUM_OF_COLUMNS } from "../../../consts";
import { GlassContainer } from "../../ui/styledComps";

export const WeatherForecastContainer = styled(GlassContainer)(({ theme }) => ({
  gridRowStart: 2,
  gridColumnStart: 1,
  gridColumnEnd: 7,
  zIndex: 1,

  marginInline: theme.spacing(4),
  border: `1px solid ${theme.palette.grey[400]}`,
  borderRadius: theme.shape.borderRadius,
  padding: theme.spacing(CONTAINER_PADDING),

  [theme.breakpoints.down("xl")]: {
    gridColumnEnd: 8,
  },
  [theme.breakpoints.down("lg")]: {
    gridColumnEnd: 9,
  },
  [theme.breakpoints.down("md")]: {
    gridColumnEnd: NUM_OF_COLUMNS + 1,
  },
}));

export const WeatherForecastRoutesContainer = styled(Box)<BoxProps<"div">>(() => ({
  position: "relative",
  overflow: "hidden",
  height: `calc(100% - 48px)`,
  width: "100%",
}));
