import { TWeatherData } from "@weather-sphere/types";

export type TCachedForecast = {
  expiresAt: number;
  data: TWeatherData;
};

export type TForecastQuery = {
  lat: number;
  lng: number;
  units: string;
  current: boolean;
};
