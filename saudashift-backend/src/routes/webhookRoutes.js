import { Hono } from "hono";
import { createDb } from "../db/client.js";
import { sign } from "../integrations/razorpay.js";
import { whatsappRepository } from "../repositories/whatsappRepository.js";
import { fail, ok } from "../utils/http.js";

// Razorpay calls this even if the owner closes the browser after paying
export const webhookRoutes = new Hono();
webhookRoutes.post("/razorpay", async (c) => {
  const text = await c.req.text();
  const secret = c.env.RAZORPAY_WEBHOOK_SECRET;
  if (!secret || c.req.header("X-Razorpay-Signature") !== (await sign(text, secret))) return fail(c, 401, "BAD_SIGNATURE", "Signature does not match.");
  const { event, payload } = JSON.parse(text);
  const payment = payload?.payment?.entity;
  if (event === "payment.captured" && payment?.order_id) await whatsappRepository(createDb(c.env.DB)).credit(payment.order_id, payment.id);
  return ok(c, { received: true });
});