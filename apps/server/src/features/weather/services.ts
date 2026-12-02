import { TWeatherData } from "@weather-sphere/types";
import { withCatch, withFetch } from "@weather-sphere/utils";
import { TCachedForecast, TForecastQuery } from "./types";
import {
  CACHE_TTL_SECONDS,
  OPEN_WEATHER_25_API_BASE_URL,
  OPEN_WEATHER_30_API_BASE_URL,
} from "../../consts";

const isCachedForecast = (value: unknown): value is TCachedForecast => {
  return (
    typeof value === "object" &&
    value !== null &&
    "expiresAt" in value &&
    typeof value.expiresAt === "number" &&
    "data" in value
  );
};

type TForecastResult = Promise<[Error, null] | [null, { data: TWeatherData; isCache: boolean }]>;

export const getForecast = async (query: TForecastQuery, env: Cloudflare.Env): TForecastResult => {
  const { lat, lng, current, units } = query;

  const cacheKey = `${current ? "weather_current_data" : "weather_forecast_data"}-${lat}/${lng}/${units}`;
  const [_, cacheResult] = await withCatch(
    env.WEATHER_APP_CACHE.get<TCachedForecast>(cacheKey, { type: "json" }),
  );

  if (isCachedForecast(cacheResult) && cacheResult.expiresAt > Date.now()) {
    return [null, { data: cacheResult.data, isCache: true }];
  }

  const baseUrl = current ? OPEN_WEATHER_25_API_BASE_URL : OPEN_WEATHER_30_API_BASE_URL;
  const url = new URL(
    `${baseUrl}?lat=${lat}&lon=${lng}&appid=${env.OPEN_WEATHER_API_KEY}&units=${units}&exclude=minutely`,
  );
  const [error, res] = await withFetch(url);

  if (error) {
    return [new Error("Failed to fetch weather data", { cause: 404 }), null];
  }

  const data = await res.json<TWeatherData>();
  const entry: TCachedForecast = {
    expiresAt: Date.now() + CACHE_TTL_SECONDS * 1_000,
    data: data,
  };

  const [putError] = await withCatch(
    env.WEATHER_APP_CACHE.put(cacheKey, JSON.stringify(entry), {
      expirationTtl: CACHE_TTL_SECONDS,
    }),
  );
  if (putError) console.error("Forecast KV write failed:", putError);

  return [null, { data, isCache: false }];
};
