import { lazy, Suspense, useEffect, useRef } from "react";
import { Box, CssBaseline, styled, type BoxProps } from "@mui/material";
import { ErrorBoundary } from "react-error-boundary";

import useFetchCities from "./hooks/useFetchCities";
import HeaderMain from "./components/Header";
import FooterMain from "./components/Footer";
import WeatherForecast from "./components/WeatherForecast";
import SnackbarContainer from "./components/ui/Feedback/SnackbarContainer";
import { GRID_GAP, NUM_OF_COLUMNS } from "./consts";
import useSnackbar from "./hooks/useSnackbar";

const EarthMain = lazy(() => import("./components/Earth"));
const SelectedCityMain = lazy(() => import("./components/Earth/SelectedCity"));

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

  return (
    <Main>
      <CssBaseline />
      <SnackbarContainer />

      <HeaderMain />
      <WeatherForecast />

      <Earth />

      <Suspense fallback={null}>
        <SelectedCityMain />
      </Suspense>

      <FooterMain />
    </Main>
  );
};

export default App;
