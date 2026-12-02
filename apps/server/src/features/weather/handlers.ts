import { createFactory } from "hono/factory";
import { validator } from "hono/validator";

import { parseCoordinate } from "../../utils";
import { getForecast } from "./services";

const factory = createFactory<{ Bindings: Cloudflare.Env }>();

const validateForecastQuery = validator("query", (query, c) => {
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
});

export const getForecastHandler = factory.createHandlers(validateForecastQuery, async (c) => {
  const [error, result] = await getForecast(c.req.valid("query"), c.env);
  if (error) {
    return c.json({ msg: "Failed to fetch weather data" }, 404);
  }
  return c.json({ results: result.data }, 200, {
    "X-Weather-Cache": result.isCache ? "HIT" : "MISS",
  });
});
