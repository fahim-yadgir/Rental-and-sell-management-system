import { Hono } from "hono";
import { createDb } from "../db/client.js";
import { requireAuth, requireRole } from "../middleware/auth.js";
import { requirePermission } from "../middleware/permissions.js";
import { alertRepository } from "../repositories/alertRepository.js";
import { planRepository } from "../repositories/planRepository.js";
import { shopRepository } from "../repositories/shopRepository.js";
import { alertService } from "../services/alertService.js";
import { planService } from "../services/planService.js";
import { ok } from "../utils/http.js";

export const alertRoutes = new Hono();
alertRoutes.get("/", requireAuth, requireRole("owner", "staff"), requirePermission("notifications", "view"), async (c) => {
  const db = createDb(c.env.DB);
  const tenant = c.get("tenant");
  const can = (module) => c.get("user").role === "owner" || tenant.permissions?.[module]?.view === true;
  const service = alertService({
    alerts: alertRepository(db, tenant), shopId: tenant.shopId, can,
    plans: planService({ plans: planRepository(db), shops: shopRepository(db) }),
  });
  return ok(c, await service.list());
});