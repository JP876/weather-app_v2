import { Hono } from "hono";

type TBindings = {};

const app = new Hono<{ Bindings: TBindings }>();

app.get("/", (c) => {
  return c.text("Hello Hono!");
});

export default app;
