import { and, asc, desc, eq, gt, inArray, lte } from "drizzle-orm";
import * as s from "../db/schema/index.js";

// Plans and platform settings are global. Subscription queries always name the shop.
export function planRepository(db) {
  const first = async (query) => (await query.limit(1))[0] ?? null;
  const live = (shopId) => and(eq(s.subscriptions.shopId, shopId), inArray(s.subscriptions.status, ["trial", "active"]));
  const cancel = (shopId) => db.update(s.subscriptions).set({ status: "cancelled" }).where(live(shopId));

  return {
    all: (activeOnly) => db.select().from(s.plans).where(activeOnly ? eq(s.plans.active, 1) : undefined).orderBy(asc(s.plans.staffLimit)),
    byId: (id) => first(db.select().from(s.plans).where(eq(s.plans.id, id))),
    byName: (name) => first(db.select().from(s.plans).where(eq(s.plans.name, name))),
    create: async (values) => (await db.insert(s.plans).values(values).returning())[0],
    update: async (id, values) => (await db.update(s.plans).set(values).where(eq(s.plans.id, id)).returning())[0] ?? null,

    current: (shopId, now = Date.now()) => first(
      db.select().from(s.subscriptions)
        .where(and(live(shopId), lte(s.subscriptions.startsAt, now), gt(s.subscriptions.endsAt, now)))
        .orderBy(desc(s.subscriptions.createdAt))
    ),
    everSubscribed: async (shopId) => !!(await first(db.select().from(s.subscriptions).where(eq(s.subscriptions.shopId, shopId)))),
    // A shop has one live subscription: the old one is cancelled in the same batch
    async replace(shopId, values) {
      await db.batch([cancel(shopId), db.insert(s.subscriptions).values({ ...values, shopId })]);
    },
    cancel,

    async setting(key, fallback) {
      const row = await first(db.select().from(s.platformSettings).where(eq(s.platformSettings.key, key)));
      return row?.value ?? fallback;
    },
    saveSetting: (key, value) => db.insert(s.platformSettings).values({ key, value })
      .onConflictDoUpdate({ target: s.platformSettings.key, set: { value } }),
  };
}
