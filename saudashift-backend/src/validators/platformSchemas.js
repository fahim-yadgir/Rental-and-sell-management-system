import { z } from "zod";

const page = { limit: z.coerce.number().int().min(1).max(50).default(20), offset: z.coerce.number().int().min(0).default(0) };
const date = z.iso.date().optional();
const status = z.enum(["open", "in_progress", "resolved"]);
const body = z.string().trim().min(2).max(2000);

export const platformSchemas = {
  subscriptions: z.object({ ...page, status: z.enum(["trial", "active", "cancelled"]).optional() }),
  revenue: z.object({ ...page, from: date, to: date }),
  activity: z.object({ ...page, shopId: z.string().max(64).optional() }),
  tickets: z.object({ ...page, status: status.optional() }),
  createTicket: z.strictObject({ subject: z.string().trim().min(3).max(150), message: body }),
  reply: z.strictObject({ message: body }),
  updateTicket: z.strictObject({ status, priority: z.enum(["low", "normal", "high"]) }).partial()
    .refine((v) => Object.keys(v).length, "Send at least one field."),
};
