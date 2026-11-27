import { Hono } from "hono";

import { withFetch } from "@weather-sphere/utils";
import { OPEN_WEATHER_25_API_BASE_URL, OPEN_WEATHER_30_API_BASE_URL } from "../../consts";

const weatherFeature = new Hono<{ Bindings: Cloudflare.Env }>()
  .get("/current", async (c) => {
    const query = c.req.query();

    if (!query?.lat || !query?.lng) {
      return c.json(
        { msg: "You must include city coordinates in the request, formatted as lat and lng." },
        400,
      );
    }

    const { lat, lng } = query;
    const units = query?.units || "metric";

    const [error, res] = await withFetch(
      `${OPEN_WEATHER_25_API_BASE_URL}?lat=${lat}&lon=${lng}&appid=${c.env.OPEN_WEATHER_API_KEY}&units=${units}&exclude=minutely`,
    );

    if (error) {
      return c.json({ msg: "Failed to fetch current weather data" }, 404);
    }

    const data = await res.json();
    return c.json({ results: data });
  })
  .get("/forecast", async (c) => {
    const query = c.req.query();

    if (!query?.lat || !query?.lng) {
      return c.json(
        { msg: "You must include city coordinates in the request, formatted as lat and lng." },
        400,
      );
    }

    const { lat, lng } = query;
    const units = query?.units || "metric";

    const [error, res] = await withFetch(
      `${OPEN_WEATHER_30_API_BASE_URL}?lat=${lat}&lon=${lng}&appid=${c.env.OPEN_WEATHER_API_KEY}&units=${units}&exclude=minutely`,
    );

    if (error) {
      return c.json({ msg: "Failed to fetch current weather data" }, 404);
    }

    const data = await res.json();
    return c.json({ results: data });
  });

export default weatherFeature;
