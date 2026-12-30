import { Hono } from "hono";
import { z } from "zod";
import { createDb } from "../db/client.js";
import { requireAuth, requireRole } from "../middleware/auth.js";
import { whatsappRepository } from "../repositories/whatsappRepository.js";
import { createOrder, sign } from "../integrations/razorpay.js";
import { AppError, ok } from "../utils/http.js";

const flag = z.boolean();
const fee = z.number().min(0).max(100_000);
const schemas = {
  settings: z.strictObject({ master: flag, on: z.record(z.string().max(20), flag) }),
  config: z.strictObject({ metaFee: fee, serviceFee: fee, lowBalance: fee, plus: flag, pro: flag, templates: z.record(z.string().max(20), z.string().max(1000)) }),
  money: z.strictObject({ shopId: z.string().min(1).max(60), amountPaise: z.number().int().min(100).max(10_000_000), reference: z.string().min(8).max(60) }),
};
const body = async (c, name) => schemas[name].parse(await c.req.json().catch(() => null));
const repo = (c) => whatsappRepository(createDb(c.env.DB));

export const whatsappRoutes = new Hono();
whatsappRoutes.use(requireAuth, requireRole("owner"));
whatsappRoutes.get("/", async (c) => {
  const { shopId } = c.get("tenant");
  const data = repo(c);
  const [config, automation, wallet, tx] = await Promise.all([
    data.config(), data.automation(shopId), data.wallet(shopId), data.transactionsOf(shopId),
  ]);
  return ok(c, { config, automation, balancePaise: wallet?.balancePaise ?? 0, tx });
});
whatsappRoutes.put("/settings", async (c) => {
  const value = await body(c, "settings");
  await repo(c).saveAutomation(c.get("tenant").shopId, value);
  return ok(c, value);
});

whatsappRoutes.post("/recharge", async (c) => {
  if (!c.env.RAZORPAY_KEY_ID) throw new AppError(503, "NO_GATEWAY", "Online payment is not set up yet. Ask SaudaShift to add money.");
  const { amountPaise } = z.strictObject({ amountPaise: z.number().int().min(10_000).max(1_000_000) }).parse(await c.req.json().catch(() => null));
  const { shopId } = c.get("tenant");
  const order = await createOrder(c.env, amountPaise, shopId);
  await repo(c).startRecharge(shopId, amountPaise, order.id);
  return ok(c, { orderId: order.id, amountPaise, keyId: c.env.RAZORPAY_KEY_ID }, 201);
});
whatsappRoutes.post("/recharge/verify", async (c) => {
  const { orderId, paymentId, signature } = z.strictObject({ orderId: z.string().max(60), paymentId: z.string().max(60), signature: z.string().max(128) })
    .parse(await c.req.json().catch(() => null));
  const secret = c.env.RAZORPAY_KEY_SECRET;
  if (!secret || signature !== (await sign(`${orderId}|${paymentId}`, secret))) throw new AppError(400, "BAD_SIGNATURE", "Payment could not be verified.");
  await repo(c).credit(orderId, paymentId, c.get("tenant").shopId);
  return ok(c, { verified: true });
});

export const whatsappAdminRoutes = new Hono();
whatsappAdminRoutes.use(requireAuth, requireRole("super_admin"));
whatsappAdminRoutes.get("/", async (c) => {
  const data = repo(c);
  const [config, shops, tx] = await Promise.all([data.config(), data.shops(), data.transactions()]);
  return ok(c, { config, shops, tx });
});
whatsappAdminRoutes.put("/config", async (c) => {
  const value = await body(c, "config");
  await repo(c).saveConfig(value);
  return ok(c, value);
});
whatsappAdminRoutes.post("/wallet", async (c) => {
  const { shopId, amountPaise, reference } = await body(c, "money");
  await repo(c).addMoney(shopId, amountPaise, reference).catch(() => {
    throw new AppError(409, "NOT_ADDED", "Money was not added. It may already be saved.");
  });
  return ok(c, { added: amountPaise }, 201);
});