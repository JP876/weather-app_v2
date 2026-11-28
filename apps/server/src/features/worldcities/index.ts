import { Hono } from "hono";

import { readCSVFile, withCatch } from "@weather-sphere/utils";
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

  if (error || result.errors) {
    return c.json({ msg: "Failed to parse csv file" }, 400);
  }

  return c.json({ results: result.data });
});

export default worldCitiesFeature;
