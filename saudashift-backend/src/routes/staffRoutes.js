import { Hono } from "hono";
import { createDb } from "../db/client.js";
import { requireAuth, requireRole } from "../middleware/auth.js";
import { authRepository } from "../repositories/authRepository.js";
import { planRepository } from "../repositories/planRepository.js";
import { planService } from "../services/planService.js";
import { shopRepository } from "../repositories/shopRepository.js";
import { staffRepository } from "../repositories/staffRepository.js";
import { tenantRepository } from "../repositories/tenantRepository.js";
import { staffService } from "../services/staffService.js";
import { ok } from "../utils/http.js";
import { readBody } from "../validators/common.js";
import { staffSchemas } from "../validators/staffSchemas.js";

const service = (c) => {
  const db = createDb(c.env.DB);
  const tenant = c.get("tenant");
  return staffService({
    staff: staffRepository(db, tenant.shopId), users: authRepository(db), plans: planService({ plans: planRepository(db), shops: shopRepository(db) }),
    repo: tenantRepository(db, tenant), user: c.get("user"), shopId: tenant.shopId,
  });
};

export const staffRoutes = new Hono();
staffRoutes.use(requireAuth, requireRole("owner"));
staffRoutes.get("/", async (c) => ok(c, await service(c).list()));
staffRoutes.post("/", async (c) => ok(c, await service(c).create(await readBody(c, staffSchemas.create)), 201));
staffRoutes.patch("/:id", async (c) =>
  ok(c, await service(c).update(c.req.param("id"), await readBody(c, staffSchemas.update))));
staffRoutes.delete("/:id", async (c) => ok(c, await service(c).deactivate(c.req.param("id"))));
