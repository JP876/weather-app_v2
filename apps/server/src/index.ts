import { Hono } from "hono";

const app = new Hono<{ Bindings: Cloudflare.Env }>();

const OPEN_WEATHER_30_API_BASE_URL = "https://api.openweathermap.org/data/3.0/onecall";
const OPEN_WEATHER_25_API_BASE_URL = "https://api.openweathermap.org/data/2.5/weather";

app.get("/", (c) => {
  return c.text("Hello Hono!");
});

export default app;
