import { Hono } from "hono";
import { ok } from "../utils/http.js";

export const health = new Hono().get("/", (c) =>
  ok(c, { status: "ok", environment: c.env.APP_ENV, time: new Date().toISOString() })
);
