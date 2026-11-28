import { Hono } from "hono";
import { csrf } from "hono/csrf";
import { secureHeaders } from "hono/secure-headers";
import { timeout } from "hono/timeout";
import { logger } from "hono/logger";
import { rateLimiter } from "hono-rate-limiter";

import weatherFeature from "./features/weather";
import worldCitiesFeature from "./features/worldcities";

const app = new Hono<{ Bindings: Cloudflare.Env }>()
  .basePath("/api/v1")
  // Middlewares
  .use(csrf())
  .use(timeout(1_000 * 60 * 2))
  .use(secureHeaders())
  .use(
    rateLimiter<{ Bindings: Cloudflare.Env }>({
      binding: (c) => c.env.MAIN_RATE_LIMITER,
      keyGenerator: (c) => c.req.header("cf-connecting-ip") ?? "",
    }),
  )
  .use(logger())
  // Routes
  .route("/weather", weatherFeature)
  .route("/worldcities", worldCitiesFeature);

export default app;
