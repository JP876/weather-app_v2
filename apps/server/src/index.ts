import { Hono } from "hono";
import { csrf } from "hono/csrf";
import { timeout } from "hono/timeout";
import { logger } from "hono/logger";

import weatherFeature from "./features/weather";

const app = new Hono<{ Bindings: Cloudflare.Env }>()
  .basePath("/api/v1")
  .use(csrf())
  .use(timeout(1_000 * 60 * 2))
  .use(logger())
  .route("/weather", weatherFeature);

export default app;
