import { notify } from "../services/whatsappNotify.js";
import { Hono } from "hono";
import { createDb } from "../db/client.js";
import { requireAuth, requireRole } from "../middleware/auth.js";
import { requirePermission } from "../middleware/permissions.js";
import { rentalRepository } from "../repositories/rentalRepository.js";
import { shopRepository } from "../repositories/shopRepository.js";
import { tenantRepository } from "../repositories/tenantRepository.js";
import { rentalService } from "../services/rentalService.js";
import { ok } from "../utils/http.js";
import { catalogSchemas } from "../validators/catalogSchemas.js";
import { readBody } from "../validators/common.js";
import { rentalSchemas } from "../validators/rentalSchemas.js";
import { salesSchemas } from "../validators/salesSchemas.js";

const service = (c) => {
  const db = createDb(c.env.DB);
  const tenant = c.get("tenant");
  return rentalService({
    rentals: rentalRepository(db, tenant), repo: tenantRepository(db, tenant),
    shops: shopRepository(db), user: c.get("user"), tenant,
  });
};
const key = (c) => catalogSchemas.key.parse(c.req.header("Idempotency-Key") ?? "");
const can = (action) => requirePermission("rentals", action);
// POST /:id/<name> with an idempotency key
const action = (path, schema, method, ...guards) => rentalRoutes.post(`/:id/${path}`, ...guards, async (c) => {
  const result = await service(c)[method](key(c), c.req.param("id"), await readBody(c, rentalSchemas[schema]));
  const event = { pay: "payment", cancel: "cancel", returnItems: "refund", return: "refund" }[method];
  if (event) await notify(c, event, c.req.param("id"));
  return ok(c, result);
});

export const rentalRoutes = new Hono();
rentalRoutes.use(requireAuth, requireRole("owner", "staff"));
rentalRoutes.get("/settings", can("view"), async (c) => ok(c, await service(c).rentalSettings()));
rentalRoutes.put("/settings", requireRole("owner"), async (c) => ok(c, await service(c).saveSettings(await readBody(c, rentalSchemas.settings))));
rentalRoutes.get("/", can("view"), async (c) => ok(c, await service(c).list(salesSchemas.query.parse(c.req.query()))));
rentalRoutes.get("/summary", requirePermission("rentals", "view"), async (c) => ok(c, await service(c).summary(salesSchemas.query.parse(c.req.query()))));
rentalRoutes.get("/:id", can("view"), async (c) => ok(c, await service(c).get(c.req.param("id"))));
rentalRoutes.post("/", can("create"), async (c) => {
  const rental = await service(c).create(key(c), await readBody(c, rentalSchemas.create));
  await notify(c, "booking", rental.id);
  await notify(c, "pickup", rental.id);
  return ok(c, rental, 201);
});
rentalRoutes.put("/:id", requireRole("owner"), async (c) =>
  ok(c, await service(c).update(key(c), c.req.param("id"), await readBody(c, rentalSchemas.update))));
rentalRoutes.delete("/:id", requireRole("owner"), async (c) => ok(c, await service(c).remove(c.req.param("id"))));
action("payments", "payment", "pay", can("collectPayment"));
action("extend", "extend", "extend", can("edit"));
action("returns", "returns", "returnItems", can("returnRental"));
action("cancel", "cancel", "cancel", requireRole("owner"));