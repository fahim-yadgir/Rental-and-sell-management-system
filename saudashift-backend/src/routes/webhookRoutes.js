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

// Meta checks the address once with GET, then POSTs delivery reports
webhookRoutes.get("/whatsapp", (c) => {
  const token = c.env.WHATSAPP_VERIFY_TOKEN;
  if (!token || c.req.query("hub.verify_token") !== token) return fail(c, 403, "BAD_TOKEN", "Verify token does not match.");
  return c.text(c.req.query("hub.challenge") ?? "");
});
webhookRoutes.post("/whatsapp", async (c) => {
  const text = await c.req.text();
  const secret = c.env.META_APP_SECRET;
  if (!secret || c.req.header("X-Hub-Signature-256") !== `sha256=${await sign(text, secret)}`) return fail(c, 401, "BAD_SIGNATURE", "Signature does not match.");
  const repo = whatsappRepository(createDb(c.env.DB));
  for (const entry of JSON.parse(text).entry ?? []) {
    for (const change of entry.changes ?? []) {
      for (const report of change.value?.statuses ?? []) await repo.deliveryStatus(report.id, report.status, report.errors?.[0]?.title ?? "");
    }
  }
  return ok(c, { received: true });
});