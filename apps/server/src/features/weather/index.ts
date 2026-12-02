import { Hono } from "hono/tiny";

import { getForecastHandler } from "./handlers";

const weatherFeature = new Hono<{ Bindings: Cloudflare.Env }>().get(
  "/forecast",
  ...getForecastHandler,
);

export default weatherFeature;
