import { Hono } from "hono";
import { validator } from "hono/validator";

import { withCatch, withFetch } from "@weather-sphere/utils";
import {
  CACHE_TTL_SECONDS,
  OPEN_WEATHER_25_API_BASE_URL,
  OPEN_WEATHER_30_API_BASE_URL,
} from "../../consts";
import { TWeatherData } from "@weather-sphere/types";

type TCachedForecast = {
  expiresAt: number;
  data: TWeatherData;
};

const isCachedForecast = (value: unknown): value is TCachedForecast => {
  return (
    typeof value === "object" &&
    value !== null &&
    "expiresAt" in value &&
    typeof value.expiresAt === "number" &&
    "data" in value
  );
};

const parseCoordinate = (value: unknown, min: number, max: number) => {
  if (typeof value !== "string" || value.trim() === "") return;

  const text = value.trim();
  const decimal = /^[+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:e[+-]?\d+)?$/i;

  if (!decimal.test(text)) return;

  const finalValue = Number(text);
  if (Number.isFinite(finalValue) && finalValue >= min && finalValue <= max) {
    return finalValue;
  }
  return;
};

const weatherFeature = new Hono<{ Bindings: Cloudflare.Env }>().get(
  "/forecast",
  validator("query", (query, c) => {
    const lat = parseCoordinate(query.lat, -90, 90);
    const lng = parseCoordinate(query.lng, -180, 180);

    const units = typeof query.units === "string" ? query.units : "metric";
    const current = !!query?.current;

    if (lat === undefined || lng === undefined) {
      return c.json({ error: "lat and lng must be valid coordinates." }, 400);
    }
    if (!["standard", "metric", "imperial"].includes(units)) {
      return c.json({ error: "Invalid units." }, 400);
    }

    return { lat, lng, units, current };
  }),
  async (c) => {
    const { lat, lng, current, units } = c.req.valid("query");

    const cacheKey = `${current ? "weather_current_data" : "weather_forecast_data"}-${lat}/${lng}/${units}`;
    const [_, cacheResult] = await withCatch(
      c.env.WEATHER_APP_CACHE.get<TCachedForecast>(cacheKey, { type: "json" }),
    );

    if (isCachedForecast(cacheResult) && cacheResult.expiresAt > Date.now()) {
      return c.json({ results: cacheResult.data }, 200, { "X-Weather-Cache": "HIT" });
    }

    const baseUrl = current ? OPEN_WEATHER_25_API_BASE_URL : OPEN_WEATHER_30_API_BASE_URL;
    const url = new URL(
      `${baseUrl}?lat=${lat}&lon=${lng}&appid=${c.env.OPEN_WEATHER_API_KEY}&units=${units}&exclude=minutely`,
    );
    const [error, res] = await withFetch(url);

    if (error) {
      return c.json({ msg: "Failed to fetch weather data" }, 404);
    }

    const data = await res.json<TWeatherData>();
    const entry: TCachedForecast = {
      expiresAt: Date.now() + CACHE_TTL_SECONDS * 1_000,
      data: data,
    };

    const cacheWrite = c.env.WEATHER_APP_CACHE.put(cacheKey, JSON.stringify(entry), {
      expirationTtl: CACHE_TTL_SECONDS,
    }).catch((error) => {
      console.error("Forecast KV write failed:", error);
    });
    c.executionCtx.waitUntil(cacheWrite);

    return c.json({ results: data }, 200, { "X-Weather-Cache": "MISS" });
  },
);

export default weatherFeature;
