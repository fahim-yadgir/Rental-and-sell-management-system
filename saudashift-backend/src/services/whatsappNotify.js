import { createDb } from "../db/client.js";
import { sendTemplate } from "../integrations/metaWhatsApp.js";
import { whatsappRepository } from "../repositories/whatsappRepository.js";

// WHATSAPP_MODE: "test" prints the message, "live" sends it through Meta, empty does nothing
export function deliver(env, shopId, event, refId) {
  const mode = env.WHATSAPP_MODE;
  if (mode !== "test" && mode !== "live") return Promise.resolve();
  const send = mode === "live" ? (message) => sendTemplate(env, message) : null;
  return whatsappRepository(createDb(env.DB)).notify(shopId, event, refId, send)
    .catch((error) => console.error("WhatsApp message failed:", error.message));
}

export const notify = (c, event, refId) => deliver(c.env, c.get("tenant").shopId, event, refId);