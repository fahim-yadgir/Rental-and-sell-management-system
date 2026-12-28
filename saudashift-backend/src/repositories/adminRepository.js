import { and, count, desc, eq, gt, gte, inArray, lt, sql } from "drizzle-orm";
import * as s from "../db/schema/index.js";

// Reads across every shop. Only Super Admin routes may use this.
export function adminRepository(db) {
  const n = async (query) => (await query)[0].n;
  const istStart = (date) => Date.parse(`${date}T00:00:00+05:30`);
  const period = ({ from, to }) => and(
    eq(s.subscriptionPayments.status, "paid"),
    from ? gte(s.subscriptionPayments.createdAt, istStart(from)) : undefined,
    to ? lt(s.subscriptionPayments.createdAt, istStart(to) + 86_400_000) : undefined
  );
  const live = () => and(inArray(s.subscriptions.status, ["trial", "active"]), gt(s.subscriptions.endsAt, Date.now()));
  const tickets = () => db.select({ ticket: s.supportTickets, shopName: s.shops.name }).from(s.supportTickets)
    .innerJoin(s.shops, eq(s.supportTickets.shopId, s.shops.id));

  return {
    async overview() {
      return {
        shops: await n(db.select({ n: count() }).from(s.shops)),
        activeShops: await n(db.select({ n: count() }).from(s.shops).where(eq(s.shops.status, "active"))),
        owners: await n(db.select({ n: count() }).from(s.users).where(eq(s.users.role, "owner"))),
        openTickets: await n(db.select({ n: count() }).from(s.supportTickets).where(eq(s.supportTickets.status, "open"))),
        subscriptionsByPlan: await db.select({ plan: s.plans.name, status: s.subscriptions.status, count: count() })
          .from(s.subscriptions).innerJoin(s.plans, eq(s.subscriptions.planId, s.plans.id))
          .where(live()).groupBy(s.plans.name, s.subscriptions.status),
        revenuePaise: await n(db.select({ n: sql`coalesce(sum(${s.subscriptionPayments.amountPaise}), 0)` }).from(s.subscriptionPayments).where(period({}))),
      };
    },
    subscriptions: ({ status, limit, offset }) => db.select({ subscription: s.subscriptions, shopName: s.shops.name, planName: s.plans.name })
      .from(s.subscriptions)
      .innerJoin(s.shops, eq(s.subscriptions.shopId, s.shops.id))
      .innerJoin(s.plans, eq(s.subscriptions.planId, s.plans.id))
      .where(status ? eq(s.subscriptions.status, status) : undefined)
      .orderBy(desc(s.subscriptions.createdAt)).limit(limit).offset(offset),

    async revenue({ limit, offset, ...range }) {
      const month = sql`strftime('%Y-%m', ${s.subscriptionPayments.createdAt} / 1000, 'unixepoch', '+5 hours', '+30 minutes')`;
      return {
        items: await db.select({ payment: s.subscriptionPayments, shopName: s.shops.name }).from(s.subscriptionPayments)
          .innerJoin(s.shops, eq(s.subscriptionPayments.shopId, s.shops.id))
          .where(period(range)).orderBy(desc(s.subscriptionPayments.createdAt)).limit(limit).offset(offset),
        months: await db.select({ month, paise: sql`sum(${s.subscriptionPayments.amountPaise})` })
          .from(s.subscriptionPayments).where(period(range)).groupBy(month).orderBy(month),
      };
    },

    activity: ({ shopId, limit, offset }) => db.select({
      id: s.activityLogs.id, action: s.activityLogs.action, meta: s.activityLogs.meta, createdAt: s.activityLogs.createdAt,
      shopName: s.shops.name, userName: s.users.name, role: s.users.role,
    }).from(s.activityLogs)
      .innerJoin(s.shops, eq(s.activityLogs.shopId, s.shops.id))
      .innerJoin(s.users, eq(s.activityLogs.userId, s.users.id))
      .where(shopId ? eq(s.activityLogs.shopId, shopId) : undefined)
      .orderBy(desc(s.activityLogs.createdAt)).limit(limit).offset(offset),

    tickets: ({ status, limit, offset }) => tickets().where(status ? eq(s.supportTickets.status, status) : undefined)
      .orderBy(desc(s.supportTickets.createdAt)).limit(limit).offset(offset),
    ticket: async (id) => (await tickets().where(eq(s.supportTickets.id, id)).limit(1))[0] ?? null,
  };
}
