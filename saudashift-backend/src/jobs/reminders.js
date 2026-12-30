import { createDb } from "../db/client.js";
import { deliver } from "../services/whatsappNotify.js";
import { today, whatsappRepository } from "../repositories/whatsappRepository.js";

// Daily: a reminder the day before a rental is due, and one when it becomes overdue
export async function reminders(env) {
  if (!["test", "live"].includes(env.WHATSAPP_MODE)) return 0;
  const repo = whatsappRepository(createDb(env.DB));
  const due = await repo.dueRentals(today(-30), today(1));
  for (const rental of due) {
    const event = rental.dueDate < today() ? "overdue" : "returnDue";
    await deliver(env, rental.shopId, event, rental.id);
  }
  return due.length;
}