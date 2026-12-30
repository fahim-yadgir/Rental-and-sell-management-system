import { and, desc, eq, gt, gte, inArray, lte, sql } from "drizzle-orm";
import * as s from "../db/schema/index.js";

const DEFAULTS = { metaFee: 0.14, serviceFee: 0.19, lowBalance: 100, plus: true, pro: true, templates: {} };

// Used when the Super Admin has not written a template
const TEXT = {
  booking: "Hello {name}, your booking {number} at {shop} is confirmed. Amount: {amount}.",
  payment: "Hello {name}, {shop} has received {amount} in total for {number}.",
  pickup: "Hello {name}, you have received the items of {number} from {shop}. Return by {date}.",
  returnDue: "Hello {name}, please return the items of {number} to {shop} by {date}.",
  overdue: "Hello {name}, the return for {number} at {shop} was due on {date}.",
  receipt: "Hello {name}, thank you for shopping at {shop}. Bill {number}: {amount}.",
  refund: "Hello {name}, {shop} has refunded your deposit for {number}.",
  cancel: "Hello {name}, your booking {number} at {shop} is cancelled.",
};
// Today's date in India, moved forward or back by some days
export const today = (days = 0) => new Date(Date.now() + days * 86_400_000).toLocaleDateString("en-CA", { timeZone: "Asia/Kolkata" });

export function whatsappRepository(db) {
  const first = async (query) => (await query.limit(1))[0];
  const config = async () => ({ ...DEFAULTS, ...(await first(db.select().from(s.platformSettings).where(eq(s.platformSettings.key, "whatsapp"))))?.value });
  const automation = async (shopId) => (await first(db.select().from(s.whatsappConfigs).where(eq(s.whatsappConfigs.shopId, shopId))))?.automation ?? { master: false, on: {} };
  const wallet = (shopId) => first(db.select().from(s.whatsappWallets).where(eq(s.whatsappWallets.shopId, shopId)));
  const transactions = (where) => db.select().from(s.whatsappWalletTransactions).where(where).orderBy(desc(s.whatsappWalletTransactions.createdAt)).limit(100);

  return {
    config, automation, wallet, transactions,
    transactionsOf: (shopId) => transactions(eq(s.whatsappWalletTransactions.shopId, shopId)),
    saveConfig: (value) => db.insert(s.platformSettings).values({ key: "whatsapp", value })
      .onConflictDoUpdate({ target: s.platformSettings.key, set: { value } }),
    saveAutomation: (shopId, value) => db.insert(s.whatsappConfigs).values({ shopId, mode: "platform", automation: value })
      .onConflictDoUpdate({ target: s.whatsappConfigs.shopId, set: { automation: value, updatedAt: Date.now() } }),
    shops: () => db.select({ shopId: s.shops.id, name: s.shops.name, balancePaise: s.whatsappWallets.balancePaise })
      .from(s.shops).leftJoin(s.whatsappWallets, eq(s.whatsappWallets.shopId, s.shops.id)),
    // Money added by hand by the Super Admin. A repeated reference fails, so it is added once
    addMoney: (shopId, amountPaise, reference) => db.batch([
      db.insert(s.whatsappWalletTransactions).values({ shopId, type: "Recharge", amountPaise, reference, status: "Completed" }),
      db.insert(s.whatsappWallets).values({ shopId, balancePaise: amountPaise }).onConflictDoUpdate({
        target: s.whatsappWallets.shopId, set: { balancePaise: sql`${s.whatsappWallets.balancePaise} + ${amountPaise}` } }),
    ]),

    // A recharge waits as Pending until Razorpay confirms it, and is added only once
    startRecharge: (shopId, amountPaise, orderId) => db.insert(s.whatsappWalletTransactions)
      .values({ shopId, type: "Recharge", amountPaise, reference: orderId, status: "Pending", razorpayOrderId: orderId }),
    async credit(orderId, paymentId, shopId) {
      const t = s.whatsappWalletTransactions;
      const [row] = await db.update(t).set({ status: "Completed", razorpayPaymentId: paymentId })
        .where(and(eq(t.razorpayOrderId, orderId), eq(t.status, "Pending"), shopId ? eq(t.shopId, shopId) : undefined)).returning();
      if (!row) return;
      await db.insert(s.whatsappWallets).values({ shopId: row.shopId, balancePaise: row.amountPaise }).onConflictDoUpdate({
        target: s.whatsappWallets.shopId, set: { balancePaise: sql`${s.whatsappWallets.balancePaise} + ${row.amountPaise}` } });
    },

    // Meta's later report: sent, delivered, read or failed. A failed message is refunded once
    async deliveryStatus(metaMessageId, status, error) {
      const m = s.whatsappMessages;
      // Reports can arrive out of order, so a later state is never replaced by an earlier one
      const earlier = { sent: ["queued"], delivered: ["queued", "sent"], read: ["queued", "sent", "delivered"], failed: ["queued", "sent"] }[status];
      if (!earlier) return;
      const [message] = await db.update(m).set({ status, error }).where(and(eq(m.metaMessageId, metaMessageId), inArray(m.status, earlier))).returning();
      if (!message || status !== "failed") return;
      await db.batch([
        db.update(s.whatsappWallets).set({ balancePaise: sql`${s.whatsappWallets.balancePaise} + ${message.costPaise}` }).where(eq(s.whatsappWallets.shopId, message.shopId)),
        db.insert(s.whatsappWalletTransactions).values({ shopId: message.shopId, type: "Refund", amountPaise: message.costPaise, reference: `refund:${message.id}`, status: "Completed" }),
      ]);
    },

    // Active rentals due by `until` (and not older than `since`), for the daily reminders
    dueRentals: (since, until) => db.select({ id: s.rentals.id, shopId: s.rentals.shopId, dueDate: s.rentals.dueDate }).from(s.rentals)
      .where(and(eq(s.rentals.status, "active"), gte(s.rentals.dueDate, since), lte(s.rentals.dueDate, until))),

    // Test mode: the message is printed in the terminal instead of being sent
    async notify(shopId, event, refId, send) {
      const setting = await automation(shopId);
      if (!setting.master || !setting.on[event]) return;
      // Only shops whose live plan includes WhatsApp
      const now = Date.now();
      const plan = await first(db.select({ features: s.plans.features }).from(s.subscriptions)
        .innerJoin(s.plans, eq(s.subscriptions.planId, s.plans.id))
        .where(and(eq(s.subscriptions.shopId, shopId), eq(s.subscriptions.status, "active"), lte(s.subscriptions.startsAt, now), gt(s.subscriptions.endsAt, now))));
      if (!plan?.features?.includes("whatsapp")) return;
      const find = (table) => first(db.select().from(table).where(and(eq(table.shopId, shopId), eq(table.id, refId))));
      const rental = await find(s.rentals);
      const bill = rental ?? (await find(s.sales));
      if (!bill?.customerId) return;
      if (event === "pickup" && !(rental && rental.startDate <= today())) return;
      if (event === "refund" && !(await first(db.select({ id: s.payments.id }).from(s.payments)
        .where(and(eq(s.payments.shopId, shopId), eq(s.payments.refId, refId), eq(s.payments.direction, "out")))))) return;
      const customer = await first(db.select().from(s.customers).where(and(eq(s.customers.shopId, shopId), eq(s.customers.id, bill.customerId))));
      if (!customer?.whatsappConsent || !customer.phone) return;
      const shop = await first(db.select().from(s.shops).where(eq(s.shops.id, shopId)));
      const { metaFee, serviceFee, templates } = await config();
      const cost = Math.round((metaFee + serviceFee) * 100);

      // One message per bill and event (each new payment counts as a new one)
      const [message] = await db.insert(s.whatsappMessages).values({
        shopId, branchId: bill.branchId, event, toPhone: customer.phone, dedupeKey: event === "payment" ? `${event}:${refId}:${bill.paidPaise}` : `${event}:${refId}`, status: "queued", costPaise: cost,
      }).onConflictDoNothing().returning();
      if (!message) return;
      const mark = (values) => db.update(s.whatsappMessages).set(values).where(eq(s.whatsappMessages.id, message.id));
      const [paid] = await db.update(s.whatsappWallets).set({ balancePaise: sql`${s.whatsappWallets.balancePaise} - ${cost}` })
        .where(and(eq(s.whatsappWallets.shopId, shopId), gte(s.whatsappWallets.balancePaise, cost))).returning();
      if (!paid) return mark({ status: "failed", costPaise: 0, error: "Low wallet balance" });
      await db.insert(s.whatsappWalletTransactions).values({ shopId, type: "Message Deduction", amountPaise: cost, reference: message.id, status: "Completed" });
      const values = {
        name: customer.name, shop: shop.name, number: bill.number, date: rental?.dueDate ?? "",
        amount: `Rs. ${((event === "payment" ? bill.paidPaise : bill.totalPaise) / 100).toFixed(2)}`,
      };
      const text = (templates[event]?.trim() || TEXT[event]).replace(/\{(\w+)\}/g, (all, key) => values[key] ?? all);
      if (!send) {
        console.log(`[WhatsApp test] ${event} to ${customer.phone}: ${text}`);
        return mark({ status: "test" });
      }
      try {
        await mark({ status: "sent", metaMessageId: await send({ event, phone: customer.phone, values }) });
      } catch (error) {
        // Not accepted by Meta: give the money back
        await db.batch([
          db.update(s.whatsappWallets).set({ balancePaise: sql`${s.whatsappWallets.balancePaise} + ${cost}` }).where(eq(s.whatsappWallets.shopId, shopId)),
          db.insert(s.whatsappWalletTransactions).values({ shopId, type: "Refund", amountPaise: cost, reference: `refund:${message.id}`, status: "Completed" }),
          mark({ status: "failed", costPaise: 0, error: error.message.slice(0, 200) }),
        ]);
      }
    },
  };
}