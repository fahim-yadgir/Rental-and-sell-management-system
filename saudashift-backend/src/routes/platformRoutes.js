import { Hono } from "hono";
import { createDb } from "../db/client.js";
import { requireAuth, requireRole } from "../middleware/auth.js";
import { adminRepository } from "../repositories/adminRepository.js";
import { planRepository } from "../repositories/planRepository.js";
import { tenantRepository } from "../repositories/tenantRepository.js";
import { supportService } from "../services/supportService.js";
import { AppError, ok } from "../utils/http.js";
import { readBody } from "../validators/common.js";
import { platformSchemas } from "../validators/platformSchemas.js";

const query = (c, name) => platformSchemas[name].parse(c.req.query());
const admins = (c) => adminRepository(createDb(c.env.DB));
const support = (c, shopId) => supportService({ repo: tenantRepository(createDb(c.env.DB), { shopId }), user: c.get("user") });

// Shop owners: their own tickets
export const supportRoutes = new Hono();
supportRoutes.use(requireAuth, requireRole("owner"));
const mine = (c) => support(c, c.get("tenant").shopId);
supportRoutes.get("/tickets", async (c) => ok(c, await mine(c).list(query(c, "tickets"))));
supportRoutes.get("/tickets/:id", async (c) => ok(c, await mine(c).get(c.req.param("id"))));
supportRoutes.post("/tickets", async (c) => ok(c, await mine(c).create(await readBody(c, platformSchemas.createTicket)), 201));
supportRoutes.post("/tickets/:id/messages", async (c) =>
  ok(c, await mine(c).reply(c.req.param("id"), await readBody(c, platformSchemas.reply), true)));

// Super Admin, mounted under /api/v1/admin
export const platformRoutes = new Hono();
platformRoutes.use(requireAuth, requireRole("super_admin"));
platformRoutes.get("/overview", async (c) => ok(c, await admins(c).overview()));
platformRoutes.get("/subscriptions", async (c) => ok(c, await admins(c).subscriptions(query(c, "subscriptions"))));
platformRoutes.get("/revenue", async (c) => ok(c, await admins(c).revenue(query(c, "revenue"))));
platformRoutes.get("/activity", async (c) => ok(c, await admins(c).activity(query(c, "activity"))));
platformRoutes.get("/settings", async (c) =>
  ok(c, { trialDays: await planRepository(createDb(c.env.DB)).setting("trialDays", 14) }));
platformRoutes.get("/tickets", async (c) => ok(c, await admins(c).tickets(query(c, "tickets"))));

async function ticketContext(c) {
  const found = await admins(c).ticket(c.req.param("id"));
  if (!found) throw new AppError(404, "NOT_FOUND", "Ticket not found.");
  return { shopName: found.shopName, id: found.ticket.id, service: support(c, found.ticket.shopId) };
}
platformRoutes.get("/tickets/:id", async (c) => {
  const { service, id, shopName } = await ticketContext(c);
  return ok(c, { ...(await service.get(id)), shopName });
});
platformRoutes.post("/tickets/:id/messages", async (c) => {
  const values = await readBody(c, platformSchemas.reply);
  const { service, id } = await ticketContext(c);
  return ok(c, await service.reply(id, values));
});
platformRoutes.patch("/tickets/:id", async (c) => {
  const values = await readBody(c, platformSchemas.updateTicket);
  const { service, id } = await ticketContext(c);
  return ok(c, await service.update(id, values));
});
