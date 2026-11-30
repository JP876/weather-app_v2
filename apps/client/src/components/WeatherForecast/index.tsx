import { lazy, memo, Suspense } from "react";

import RouterMain from "../Router";
import { WeatherForecastContainer, WeatherForecastRoutesContainer } from "./stlyedComps";

const CitiesNavigation = lazy(() => import("./CitiesNavigation"));

const WeatherForecast = () => {
  return (
    <WeatherForecastContainer id="wether-forecast-container-height">
      <Suspense fallback={null}>
        <CitiesNavigation />
      </Suspense>
      <WeatherForecastRoutesContainer id="forecast-routes-container">
        <RouterMain />
      </WeatherForecastRoutesContainer>
    </WeatherForecastContainer>
  );
};

export default memo(WeatherForecast);
