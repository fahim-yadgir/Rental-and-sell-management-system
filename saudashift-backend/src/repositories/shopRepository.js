import { and, count, desc, eq, like, or, sql } from "drizzle-orm";
import * as s from "../db/schema/index.js";

// The shops table is the tenant itself, so it is always addressed by id
export function shopRepository(db) {
  const owner = { name: s.users.name, email: s.users.email, phone: s.users.phone };
  const joined = () => db.select({ shop: s.shops, owner }).from(s.shops).innerJoin(s.users, eq(s.shops.ownerUserId, s.users.id));

  return {
    async byId(shopId) {
      const [row] = await db.select().from(s.shops).where(eq(s.shops.id, shopId)).limit(1);
      return row ?? null;
    },
    async update(shopId, values) {
      const [row] = await db.update(s.shops).set(values).where(eq(s.shops.id, shopId)).returning();
      return row ?? null;
    },

    // Super Admin only (enforced by the route)
    list({ search, status, limit, offset }) {
      const term = `%${search}%`;
      // Each row also carries the live plan (none means Basic) and the active staff count
      const now = Date.now();
      return db.select({
        shop: s.shops, owner,
        planName: sql`(SELECT p.name FROM subscriptions sub JOIN plans p ON p.id = sub.plan_id
          WHERE sub.shop_id = shops.id AND sub.status IN ('trial', 'active') AND sub.starts_at <= ${now} AND sub.ends_at > ${now}
          ORDER BY sub.created_at DESC LIMIT 1)`.as("plan_name"),
        staffCount: sql`(SELECT count(*) FROM staff st WHERE st.shop_id = shops.id AND st.status = 'active')`.as("staff_count"),
      }).from(s.shops).innerJoin(s.users, eq(s.shops.ownerUserId, s.users.id)).where(and(
        status ? eq(s.shops.status, status) : undefined,
        search ? or(like(s.shops.name, term), like(s.users.name, term), like(s.users.email, term), like(s.users.phone, term)) : undefined
      )).orderBy(desc(s.shops.createdAt)).limit(limit).offset(offset);
    },
    async detail(shopId) {
      const [row] = await joined().where(eq(s.shops.id, shopId)).limit(1);
      if (!row) return null;
      const total = async (table) => (await db.select({ n: count() }).from(table).where(eq(table.shopId, shopId)))[0].n;
      return { ...row, branchCount: await total(s.branches), staffCount: await total(s.staff) };
    },
  };
}