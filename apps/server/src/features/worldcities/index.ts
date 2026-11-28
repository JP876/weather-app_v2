import { Hono } from "hono";

import { findTimezone, readCSVFile, withCatch } from "@weather-sphere/utils";
import { TCity } from "@weather-sphere/types";

const worldCitiesFeature = new Hono<{ Bindings: Cloudflare.Env }>().get("/", async (c) => {
  const [csvError, res] = await withCatch(
    c.env.ASSETS.fetch(new URL("https://assets/worldcities.csv")),
  );

  if (csvError) {
    return c.json({ msg: "Failed to load worldcities.csv" }, 400);
  }

  const file = await res.text();
  const [error, result] = await withCatch(readCSVFile<TCity>(file));

  if (error || (Array.isArray(result.errors) && result.errors.length > 0)) {
    return c.json({ msg: "Failed to parse csv file" }, 400);
  }

  const results = result.data.map((city) => ({
    ...city,
    timezone: findTimezone(+city.lat, +city.lng),
  }));

  return c.json({ results: results });
});

export default worldCitiesFeature;
