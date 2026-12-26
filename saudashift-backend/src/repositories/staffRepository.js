import { and, count, desc, eq } from "drizzle-orm";
import * as s from "../db/schema/index.js";

// Every query here is limited to one shop
export function staffRepository(db, shopId) {
  const mine = (table, ...extra) => and(eq(table.shopId, shopId), ...extra);
  const select = () => db.select({
    id: s.staff.id, userId: s.staff.userId, status: s.staff.status, permissions: s.staff.permissions,
    name: s.users.name, email: s.users.email, phone: s.users.phone,
  }).from(s.staff).innerJoin(s.users, eq(s.staff.userId, s.users.id));

  const links = (staffId, branchIds) =>
    branchIds.map((branchId) => db.insert(s.staffBranches).values({ shopId, staffId, branchId }));

  async function withBranches(rows) {
    const assigned = await db.select().from(s.staffBranches).where(mine(s.staffBranches));
    return rows.map((row) => ({ ...row, branchIds: assigned.filter((a) => a.staffId === row.id).map((a) => a.branchId) }));
  }

  return {
    list: async () => withBranches(await select().where(mine(s.staff)).orderBy(desc(s.staff.createdAt))),
    async get(id) {
      const rows = await select().where(mine(s.staff, eq(s.staff.id, id))).limit(1);
      return rows.length ? (await withBranches(rows))[0] : null;
    },
    async activeCount() {
      const [row] = await db.select({ n: count() }).from(s.staff).where(mine(s.staff, eq(s.staff.status, "active")));
      return row.n;
    },
    async create({ name, email, phone, permissions, branchIds }) {
      const userId = crypto.randomUUID();
      const id = crypto.randomUUID();
      await db.batch([
        db.insert(s.users).values({ id: userId, name, email, phone, role: "staff" }),
        db.insert(s.staff).values({ id, shopId, userId, permissions }),
        ...links(id, branchIds),
      ]);
      return id;
    },
    // `member` must come from get(), so it is known to belong to this shop
    async update(member, { name, phone, permissions, status, branchIds }) {
      const profile = { name, phone };
      const access = { permissions, status };
      const set = (values) => Object.values(values).some((v) => v !== undefined);
      const queries = [];
      if (set(profile)) queries.push(db.update(s.users).set(profile).where(eq(s.users.id, member.userId)));
      if (set(access)) queries.push(db.update(s.staff).set(access).where(mine(s.staff, eq(s.staff.id, member.id))));
      if (branchIds) {
        queries.push(db.delete(s.staffBranches).where(mine(s.staffBranches, eq(s.staffBranches.staffId, member.id))));
        queries.push(...links(member.id, branchIds));
      }
      if (status === "inactive") {
        queries.push(db.update(s.sessions).set({ revokedAt: Date.now() }).where(eq(s.sessions.userId, member.userId)));
      }
      await db.batch(queries);
    },
  };
}
