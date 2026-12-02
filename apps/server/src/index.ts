import { Hono } from "hono/tiny";
import { csrf } from "hono/csrf";
import { cors } from "hono/cors";
import { secureHeaders } from "hono/secure-headers";
import { timeout } from "hono/timeout";
import { logger } from "hono/logger";
import { rateLimiter } from "hono-rate-limiter";

import weatherFeature from "./features/weather";

const app = new Hono<{ Bindings: Cloudflare.Env }>()
  .basePath("/api/v1")
  // Middlewares
  .use(csrf())
  .use(
    cors({
      origin: (_, c) => c.env.CORS_ORIGIN,
      allowMethods: ["GET"],
      maxAge: 600,
    }),
  )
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
  .route("/weather", weatherFeature);

export default app;
