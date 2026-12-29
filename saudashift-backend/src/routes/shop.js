import { Hono } from "hono";
import { createDb } from "../db/client.js";
import { requireAuth, requireRole } from "../middleware/auth.js";
import { planRepository } from "../repositories/planRepository.js";
import { planService } from "../services/planService.js";
import { shopRepository } from "../repositories/shopRepository.js";
import { tenantRepository } from "../repositories/tenantRepository.js";
import { shopService } from "../services/shopService.js";
import { ok } from "../utils/http.js";
import { readBody } from "../validators/common.js";
import { shopSchemas } from "../validators/shop.js";

const service = (c) => {
  const db = createDb(c.env.DB);
  const shops = shopRepository(db);
  const tenant = c.get("tenant");
  return shopService({
    shops, repo: tenantRepository(db, tenant), user: c.get("user"), shopId: tenant.shopId,
    plans: planService({ plans: planRepository(db), shops }),
  });
};
const shopId = (c) => c.get("tenant").shopId;
const ownerOnly = requireRole("owner");

export const shopRoutes = new Hono();
shopRoutes.use(requireAuth, requireRole("owner", "staff"));
shopRoutes.get("/", async (c) => ok(c, await service(c).shop(shopId(c))));
shopRoutes.patch("/", ownerOnly, async (c) =>
  ok(c, await service(c).updateShop(shopId(c), await readBody(c, shopSchemas.updateShop))));

// The logo is kept in R2, one file per shop
const logoKey = (c) => `logos/${shopId(c)}`;
shopRoutes.get("/logo", async (c) => {
  const file = await c.env.FILES.get(logoKey(c));
  return ok(c, { logo: file ? await file.text() : "" });
});
shopRoutes.put("/logo", ownerOnly, async (c) => {
  const { logo } = await readBody(c, shopSchemas.logo);
  await c.env.FILES.put(logoKey(c), logo);
  return ok(c, { logo });
});

export const branchRoutes = new Hono();
branchRoutes.use(requireAuth, requireRole("owner", "staff"));
branchRoutes.get("/", async (c) => ok(c, await service(c).listBranches({ limit: 100 })));
branchRoutes.post("/", ownerOnly, async (c) =>
  ok(c, await service(c).createBranch(await readBody(c, shopSchemas.createBranch)), 201));
branchRoutes.patch("/:id", ownerOnly, async (c) =>
  ok(c, await service(c).updateBranch(c.req.param("id"), await readBody(c, shopSchemas.updateBranch))));
branchRoutes.delete("/:id", ownerOnly, async (c) => {
  await service(c).deleteBranch(c.req.param("id"));
  return ok(c, { deleted: true });
});