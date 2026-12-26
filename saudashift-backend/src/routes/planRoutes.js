import { Hono } from "hono";
import { createDb } from "../db/client.js";
import * as s from "../db/schema/index.js";
import { requireAuth, requireRole } from "../middleware/auth.js";
import { planRepository } from "../repositories/planRepository.js";
import { shopRepository } from "../repositories/shopRepository.js";
import { tenantRepository } from "../repositories/tenantRepository.js";
import { planService } from "../services/planService.js";
import { AppError, ok } from "../utils/http.js";
import { readBody } from "../validators/common.js";
import { planSchemas } from "../validators/planSchemas.js";

const parts = (c) => {
  const db = createDb(c.env.DB);
  const plans = planRepository(db);
  const shops = shopRepository(db);
  return { db, plans, shops, service: planService({ plans, shops }) };
};

export const planList = new Hono();
planList.get("/", requireAuth, async (c) => ok(c, await parts(c).plans.all(true)));

export const subscriptionRoutes = new Hono();
subscriptionRoutes.use(requireAuth, requireRole("owner", "staff"));
subscriptionRoutes.get("/", async (c) => ok(c, await parts(c).service.entitlements(c.get("tenant").shopId)));
subscriptionRoutes.post("/trial", requireRole("owner"), async (c) => {
  const { planId } = await readBody(c, planSchemas.trial);
  return ok(c, await parts(c).service.startTrial(c.get("tenant").shopId, planId), 201);
});

// Mounted under /api/v1/admin
export const adminPlanRoutes = new Hono();
adminPlanRoutes.use(requireAuth, requireRole("super_admin"));
const missing = (what) => new AppError(404, "NOT_FOUND", `${what} not found.`);

async function shopFor(c) {
  const context = parts(c);
  const shop = await context.shops.byId(c.req.param("id"));
  if (!shop) throw missing("Shop");
  const log = (action, meta) => tenantRepository(context.db, { shopId: shop.id })
    .insert(s.activityLogs, { userId: c.get("user").id, action, meta });
  return { ...context, shop, log };
}

adminPlanRoutes.get("/plans", async (c) => ok(c, await parts(c).plans.all(false)));
adminPlanRoutes.post("/plans", async (c) => ok(c, await parts(c).plans.create(await readBody(c, planSchemas.create)), 201));
adminPlanRoutes.patch("/plans/:id", async (c) => {
  const values = await readBody(c, planSchemas.update);
  const { plans } = parts(c);
  const existing = await plans.byId(c.req.param("id"));
  if (!existing) throw missing("Plan");
  // Shops without a subscription fall back to the plan called Basic
  if (existing.name === "Basic" && values.name && values.name !== "Basic") {
    throw new AppError(409, "PROTECTED_PLAN", "The Basic plan cannot be renamed.");
  }
  return ok(c, await plans.update(existing.id, values));
});

adminPlanRoutes.put("/settings", async (c) => {
  const { trialDays } = await readBody(c, planSchemas.settings);
  await parts(c).plans.saveSetting("trialDays", trialDays);
  return ok(c, { trialDays });
});

adminPlanRoutes.get("/shops/:id/subscription", async (c) => {
  const { service, shop } = await shopFor(c);
  return ok(c, await service.entitlements(shop.id));
});
adminPlanRoutes.post("/shops/:id/subscription", async (c) => {
  const values = await readBody(c, planSchemas.assign);
  const { service, shop, log } = await shopFor(c);
  const result = await service.assign(shop.id, values);
  await log("admin.subscription.assign", values);
  return ok(c, result, 201);
});
adminPlanRoutes.delete("/shops/:id/subscription", async (c) => {
  const { plans, shop, log } = await shopFor(c);
  await plans.cancel(shop.id);
  await log("admin.subscription.cancel", {});
  return ok(c, { cancelled: true });
});
