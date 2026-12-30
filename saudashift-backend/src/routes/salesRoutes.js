import { notify } from "../services/whatsappNotify.js";
import { Hono } from "hono";
import { createDb } from "../db/client.js";
import * as s from "../db/schema/index.js";
import { requireAuth, requireRole } from "../middleware/auth.js";
import { requirePermission } from "../middleware/permissions.js";
import { salesRepository } from "../repositories/salesRepository.js";
import { shopRepository } from "../repositories/shopRepository.js";
import { tenantRepository } from "../repositories/tenantRepository.js";
import { salesService } from "../services/salesService.js";
import { ok } from "../utils/http.js";
import { catalogSchemas } from "../validators/catalogSchemas.js";
import { readBody } from "../validators/common.js";
import { salesSchemas } from "../validators/salesSchemas.js";

const service = (c) => {
  const db = createDb(c.env.DB);
  const tenant = c.get("tenant");
  return salesService({
    sales: salesRepository(db, tenant), repo: tenantRepository(db, tenant),
    shops: shopRepository(db), user: c.get("user"), tenant,
  });
};
const key = (c) => catalogSchemas.key.parse(c.req.header("Idempotency-Key") ?? "");
const query = (c) => salesSchemas.query.parse(c.req.query());
const shopUser = [requireAuth, requireRole("owner", "staff")];

function contactRoutes(table, module, create, update) {
  const routes = new Hono();
  routes.use(...shopUser);
  if (table === s.customers) {
    routes.get("/summary", requirePermission(module, "view"), async (c) => ok(c, await service(c).customerSummary(query(c))));
  }
  routes.get("/", requirePermission(module, "view"), async (c) => ok(c, await service(c).contacts(table, query(c))));
  routes.post("/", requirePermission(module, "create"), async (c) =>
    ok(c, await service(c).saveContact(table, await readBody(c, create)), 201));
  routes.patch("/:id", requirePermission(module, "edit"), async (c) =>
    ok(c, await service(c).saveContact(table, await readBody(c, update), c.req.param("id"))));
  return routes;
}

export const customerRoutes = contactRoutes(s.customers, "customers", salesSchemas.createCustomer, salesSchemas.updateCustomer);
customerRoutes.get("/:id", requirePermission("customers", "view"), async (c) => ok(c, await service(c).customer(c.req.param("id"))));
customerRoutes.delete("/:id", requireRole("owner"), async (c) => ok(c, await service(c).deleteCustomer(c.req.param("id"))));
export const supplierRoutes = contactRoutes(s.suppliers, "purchases", salesSchemas.createSupplier, salesSchemas.updateSupplier);

supplierRoutes.delete("/:id", requireRole("owner"), async (c) => ok(c, await service(c).deleteSupplier(c.req.param("id"))));

export const saleRoutes = new Hono();
saleRoutes.use(...shopUser);
saleRoutes.get("/tax-settings", requirePermission("sales", "view"), async (c) => ok(c, await service(c).taxSettings()));
saleRoutes.put("/tax-settings", requireRole("owner"), async (c) => ok(c, await service(c).saveTax(await readBody(c, salesSchemas.tax))));
saleRoutes.get("/", requirePermission("sales", "view"), async (c) => ok(c, await service(c).list(query(c))));
saleRoutes.get("/summary", requirePermission("sales", "view"), async (c) => ok(c, await service(c).summary(query(c))));
saleRoutes.get("/:id", requirePermission("sales", "view"), async (c) => ok(c, await service(c).get(c.req.param("id"))));
saleRoutes.post("/", requirePermission("sales", "create"), async (c) => {
  const sale = await service(c).create(key(c), await readBody(c, salesSchemas.createSale));
  await notify(c, "receipt", sale.id);
  return ok(c, sale, 201);
});
saleRoutes.post("/:id/payments", requirePermission("sales", "collectPayment"), async (c) => {
  const result = await service(c).pay(key(c), c.req.param("id"), await readBody(c, salesSchemas.payment));
  await notify(c, "payment", c.req.param("id"));
  return ok(c, result);
});
saleRoutes.post("/:id/returns", requireRole("owner"), async (c) =>
  ok(c, await service(c).returnItems(key(c), c.req.param("id"), await readBody(c, salesSchemas.returnItems))));

export const paymentRoutes = new Hono();
paymentRoutes.use(requireAuth, requireRole("owner"));
paymentRoutes.post("/:id/verify", async (c) => ok(c, await service(c).verifyPayment(c.req.param("id"))));