import { and, eq, getTableName, inArray, or } from "drizzle-orm";
import { AppError } from "../utils/http.js";

// Columns that tie a row to a branch. A transfer is visible from either end.
function branchColumns(table) {
  if (getTableName(table) === "branches") return [table.id];
  return [table.branchId, table.fromBranchId, table.toBranchId].filter(Boolean);
}

// The only way services may touch shop data. `tenant` comes from the session:
//   { shopId, branchIds }  branchIds = null means every branch (owner)
export function tenantRepository(db, tenant) {
  if (!tenant?.shopId) throw new AppError(403, "NO_TENANT", "No shop selected.");
  const { shopId, branchIds = null } = tenant;

  // Every read and write goes through this filter
  const scope = (table, ...extra) => {
    if (!table.shopId) throw new Error("Not a shop-owned table.");
    const limits = branchIds ? branchColumns(table).map((column) => inArray(column, branchIds)) : [];
    return and(eq(table.shopId, shopId), limits.length ? or(...limits) : undefined, ...extra);
  };
  const checkBranch = (table, values) => {
    if (branchIds && table.branchId && !branchIds.includes(values.branchId)) {
      throw new AppError(403, "BRANCH_DENIED", "You cannot use this branch.");
    }
  };

  return {
    match: (table, column, value) => eq(table[column], value),
    list: (table, { where, limit = 50, offset = 0 } = {}) =>
      db.select().from(table).where(scope(table, where)).limit(Math.min(limit, 100)).offset(offset),
    async get(table, id) {
      const [row] = await db.select().from(table).where(scope(table, eq(table.id, id))).limit(1);
      return row ?? null;
    },
    async insert(table, values) {
      checkBranch(table, values);
      const [row] = await db.insert(table).values({ ...values, shopId }).returning();
      return row;
    },
    async update(table, id, values) {
      const { id: _id, shopId: _shop, createdAt: _created, ...changes } = values;
      if (changes.branchId !== undefined) checkBranch(table, changes);
      const [row] = await db.update(table).set(changes).where(scope(table, eq(table.id, id))).returning();
      return row ?? null;
    },
    async remove(table, id) {
      const rows = await db.delete(table).where(scope(table, eq(table.id, id))).returning({ id: table.id });
      return rows.length === 1;
    },
  };
}
