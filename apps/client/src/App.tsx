import { lazy, Suspense, useEffect, useRef } from "react";
import { Box, CssBaseline, Stack, styled, Typography, type BoxProps } from "@mui/material";
import { ErrorBoundary } from "react-error-boundary";
import ErrorIcon from "@mui/icons-material/Error";

import useFetchCities from "./hooks/useFetchCities";
import HeaderMain from "./components/Header";
import SnackbarContainer from "./components/ui/Feedback/SnackbarContainer";
import { GRID_GAP, NUM_OF_COLUMNS } from "./consts";
import useSnackbar from "./hooks/useSnackbar";
import { FooterContainer } from "./components/Footer/styledComps";
import { WeatherForecastContainer } from "./components/WeatherForecast/stlyedComps";
import useOpfsStorageSync from "./hooks/useOpfsStorageSync";

const EarthMain = lazy(() => import("./components/Earth"));
const SelectedCityMain = lazy(() => import("./components/Earth/SelectedCity"));
const FooterMain = lazy(() => import("./components/Footer"));
const WeatherForecast = lazy(() => import("./components/WeatherForecast"));

const AppContainer = (props: BoxProps) => <Box component="main" {...props} />;

const Main = styled(AppContainer)(({ theme }) => ({
  "--header-height": "3.6rem",
  "--footer-height": "3.6rem",
  "--content-height": `calc(100vh - var(--header-height) - var(--footer-height) - 2 * ${theme.spacing(GRID_GAP)})`,

  scrollbarWidth: "thin",
  scrollbarColor: `${theme.palette.primary.light} transparent`,
  scrollBehavior: "smooth",
  scrollMargin: 0,

  backgroundColor: "#000011",

  height: "100vh",
  width: "100vw",
  overflow: "hidden",
  display: "grid",
  gridTemplateColumns: `repeat(${NUM_OF_COLUMNS}, 1fr)`,
  gridTemplateRows: `var(--header-height) var(--content-height) var(--footer-height)`,
  gap: theme.spacing(GRID_GAP),
}));

const EarthMainContainer = styled(Box)(({ theme }) => ({
  position: "fixed",
  width: "132vw",
  height: "100vh",
  overflow: "hidden",

  [theme.breakpoints.down("md")]: {
    width: "100vw",
  },
}));

const Earth = () => {
  const { openSnackbar } = useSnackbar();

  const handleOnError = () => {
    openSnackbar({
      severity: "error",
      message:
        "3D content couldn't be started. Your browser or device may have run out of graphics resources. Try reloading the page, closing other tabs or 3D content, or using an up-to-date browser with hardware acceleration enabled.",
    });
  };

  return (
    <EarthMainContainer>
      <ErrorBoundary fallbackRender={() => null} onError={handleOnError}>
        <Suspense fallback={null}>
          <EarthMain />
        </Suspense>
      </ErrorBoundary>
    </EarthMainContainer>
  );
};

const WeatherForecastFallback = () => {
  return (
    <WeatherForecastContainer
      sx={{ display: "flex", justifyContent: "center", alignItems: "center" }}
    >
      <Stack
        sx={{
          gap: 2,
          paddingInline: 4,
          alignItems: "center",
          textAlign: "center",
          textWrap: "balance",
        }}
      >
        <ErrorIcon fontSize="large" color="error" />
        <Typography variant="subtitle1">
          The weather forecast failed to load. Refresh the page to try again.
        </Typography>
      </Stack>
    </WeatherForecastContainer>
  );
};

const App = () => {
  const justMounted = useRef(true);

  const cities = useFetchCities();

  useEffect(() => {
    if (justMounted.current) {
      (async () => {
        await Promise.allSettled([cities.handleFetch()]);
      })();
    }
    justMounted.current = false;
  }, [cities]);

  useEffect(() => {
    const event = new CustomEvent("second-passed");
    const interval = setInterval(() => {
      document.dispatchEvent(event);
    }, 1_000);
    return () => {
      clearInterval(interval);
    };
  }, []);

  useOpfsStorageSync();

  return (
    <Main>
      <CssBaseline />
      <SnackbarContainer />

      <HeaderMain />
      <ErrorBoundary fallback={<WeatherForecastFallback />}>
        <Suspense fallback={<WeatherForecastContainer />}>
          <WeatherForecast />
        </Suspense>
      </ErrorBoundary>

      <Earth />

      <Suspense fallback={null}>
        <SelectedCityMain />
      </Suspense>

      <Suspense fallback={<FooterContainer component="footer" onlyTopShadow />}>
        <FooterMain />
      </Suspense>
    </Main>
  );
};

export default App;
