import { Hono } from "hono";
import { createDb } from "../db/client.js";
import * as s from "../db/schema/index.js";
import { requireAuth, requireRole } from "../middleware/auth.js";
import { authRepository } from "../repositories/authRepository.js";
import { shopRepository } from "../repositories/shopRepository.js";
import { tenantRepository } from "../repositories/tenantRepository.js";
import { AppError, ok } from "../utils/http.js";
import { readBody } from "../validators/common.js";
import { shopSchemas } from "../validators/shop.js";

export const admin = new Hono();
admin.use(requireAuth, requireRole("super_admin"));

const notFound = () => new AppError(404, "NOT_FOUND", "Shop not found.");
const log = (db, c, shopId, action, meta) =>
  tenantRepository(db, { shopId }).insert(s.activityLogs, { userId: c.get("user").id, action, meta });

admin.get("/shops", async (c) =>
  ok(c, await shopRepository(createDb(c.env.DB)).list(shopSchemas.adminQuery.parse(c.req.query()))));

admin.get("/shops/:id", async (c) => {
  const shop = await shopRepository(createDb(c.env.DB)).detail(c.req.param("id"));
  if (!shop) throw notFound();
  return ok(c, shop);
});

// The owner has no password yet and sets one through "forgot password"
admin.post("/shops", async (c) => {
  const { ownerName, ...details } = await readBody(c, shopSchemas.adminCreate);
  const db = createDb(c.env.DB);
  const users = authRepository(db);
  if (await users.userByEmail(details.email)) throw new AppError(409, "ALREADY_EXISTS", "This email is already registered.");
  const { shopId } = await users.createOwner({ ...details, name: ownerName, passwordHash: "", status: "active" });
  await log(db, c, shopId, "admin.shop.create", {});
  return ok(c, await shopRepository(db).detail(shopId), 201);
});

admin.patch("/shops/:id", async (c) => {
  const values = await readBody(c, shopSchemas.adminUpdate);
  const db = createDb(c.env.DB);
  const shop = await shopRepository(db).update(c.req.param("id"), values);
  if (!shop) throw notFound();
  await log(db, c, shop.id, "admin.shop.update", values);
  return ok(c, shop);
});
