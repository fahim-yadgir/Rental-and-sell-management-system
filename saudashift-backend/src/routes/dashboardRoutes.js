import { Hono } from "hono";
import { z } from "zod";
import { createDb } from "../db/client.js";
import { requireAuth, requireRole } from "../middleware/auth.js";
import { dashboardRepository } from "../repositories/dashboardRepository.js";
import { ok } from "../utils/http.js";

const date = z.string().regex(/^(\d{4}-\d{2}-\d{2})?$/);
const query = z.object({
  from: date.default(""), to: date.default(""), today: date.min(10),
  method: z.enum(["all", "cash", "online", "upi", "card", "bank"]).default("all"),
  tz: z.coerce.number().int().min(-840).max(840).default(0),
});

export const dashboardRoutes = new Hono();
dashboardRoutes.get("/", requireAuth, requireRole("owner"), async (c) => {
  const { from, to, ...rest } = query.parse(c.req.query());
  const repo = dashboardRepository(createDb(c.env.DB), c.get("tenant"));
  return ok(c, await repo.summary({ ...rest, from: from || "0000-01-01", to: to || "9999-12-31" }));
});