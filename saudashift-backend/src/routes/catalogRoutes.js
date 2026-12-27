import { Hono } from "hono";
import { createDb } from "../db/client.js";
import { requireAuth, requireRole } from "../middleware/auth.js";
import { requirePermission } from "../middleware/permissions.js";
import { catalogRepository } from "../repositories/catalogRepository.js";
import { tenantRepository } from "../repositories/tenantRepository.js";
import { catalogService } from "../services/catalogService.js";
import { ok } from "../utils/http.js";
import { catalogSchemas } from "../validators/catalogSchemas.js";
import { readBody } from "../validators/common.js";

const service = (c) => {
  const db = createDb(c.env.DB);
  const tenant = c.get("tenant");
  return catalogService({ catalog: catalogRepository(db, tenant), repo: tenantRepository(db, tenant), user: c.get("user") });
};
const can = (action) => requirePermission("products", action);
const key = (c) => catalogSchemas.key.parse(c.req.header("Idempotency-Key") ?? "");

export const productRoutes = new Hono();
productRoutes.use(requireAuth, requireRole("owner", "staff"));
productRoutes.get("/", can("view"), async (c) => ok(c, await service(c).list(catalogSchemas.productQuery.parse(c.req.query()))));
productRoutes.get("/:id", can("view"), async (c) => ok(c, await service(c).get(c.req.param("id"))));
productRoutes.get("/:id/movements", can("view"), async (c) => ok(c, await service(c).movements(c.req.param("id"))));
productRoutes.post("/", can("create"), async (c) =>
  ok(c, await service(c).create(await readBody(c, catalogSchemas.createProduct)), 201));
productRoutes.patch("/:id", can("edit"), async (c) =>
  ok(c, await service(c).update(c.req.param("id"), await readBody(c, catalogSchemas.updateProduct))));

export const inventoryRoutes = new Hono();
inventoryRoutes.use(requireAuth, requireRole("owner", "staff"));
inventoryRoutes.get("/low-stock", can("view"), async (c) => ok(c, await service(c).lowStock()));
inventoryRoutes.post("/adjust", can("edit"), async (c) =>
  ok(c, await service(c).adjust(key(c), await readBody(c, catalogSchemas.adjust))));
inventoryRoutes.put("/min-stock", can("edit"), async (c) =>
  ok(c, await service(c).setMinStock(await readBody(c, catalogSchemas.minStock))));
inventoryRoutes.post("/transfer", requireRole("owner"), async (c) =>
  ok(c, await service(c).transfer(key(c), await readBody(c, catalogSchemas.transfer))));
