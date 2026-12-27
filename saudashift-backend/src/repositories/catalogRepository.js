import { and, desc, eq, inArray, like, lte, or, sql } from "drizzle-orm";
import * as s from "../db/schema/index.js";
import { onceOnly, stockChange } from "./stockStatements.js";

// Products and stock of one shop. Staff are limited to their branches.
export function catalogRepository(db, { shopId, branchIds = null }) {
  const mine = (table, ...extra) => and(eq(table.shopId, shopId), ...extra);
  const inBranches = (column) => (branchIds ? inArray(column, branchIds) : undefined);
  const row = (branchId, productId) =>
    mine(s.inventory, eq(s.inventory.branchId, branchId), eq(s.inventory.productId, productId));

  const change = (branchId, productId, by, reason, refId) =>
    stockChange(db, shopId, { branchId, productId, by, reason, refId });
  const once = (guard) => onceOnly(db, shopId, guard);

  return {
    async products({ search, type, status, limit, offset }) {
      const term = `%${search}%`;
      const rows = await db.select().from(s.products).where(mine(s.products,
        eq(s.products.status, status),
        type ? eq(s.products.type, type) : undefined,
        search ? or(like(s.products.name, term), like(s.products.code, term), like(s.products.category, term)) : undefined
      )).orderBy(desc(s.products.createdAt), s.products.id).limit(limit).offset(offset);
      return this.withStock(rows);
    },
    async withStock(rows) {
      if (!rows.length) return [];
      const ids = rows.map((r) => r.id);
      const stock = await db.select().from(s.inventory)
        .where(mine(s.inventory, inArray(s.inventory.productId, ids), inBranches(s.inventory.branchId)));
      return rows.map((product) => {
        const own = stock.filter((item) => item.productId === product.id);
        return {
          ...product,
          quantity: own.reduce((sum, item) => sum + item.onHand, 0),
          stock: own.map(({ branchId, onHand, minStock }) => ({ branchId, onHand, minStock })),
        };
      });
    },
    lowStock: () => db.select({
      productId: s.products.id, name: s.products.name, branchId: s.inventory.branchId,
      onHand: s.inventory.onHand, minStock: s.inventory.minStock,
    }).from(s.inventory).innerJoin(s.products, eq(s.inventory.productId, s.products.id))
      .where(mine(s.inventory, lte(s.inventory.onHand, s.inventory.minStock), eq(s.products.status, "active"), inBranches(s.inventory.branchId)))
      .limit(100),
    movements: (productId) => db.select().from(s.stockMovements)
      .where(mine(s.stockMovements, eq(s.stockMovements.productId, productId), inBranches(s.stockMovements.branchId)))
      .orderBy(desc(s.stockMovements.createdAt)).limit(100),

    adjust: (guard, { branchId, productId, change: by, reason }) =>
      db.batch([once(guard), ...change(branchId, productId, by, reason)]),
    async transfer(guard, { fromBranchId, toBranchId, productId, quantity }) {
      const id = crypto.randomUUID();
      await db.batch([
        once(guard),
        ...change(fromBranchId, productId, -quantity, "transfer_out", id),
        ...change(toBranchId, productId, quantity, "transfer_in", id),
        db.insert(s.stockTransfers).values({ id, shopId, fromBranchId, toBranchId, productId, quantity }),
      ]);
      return id;
    },
    async setMinStock({ branchId, productId, minStock }) {
      await db.batch([
        db.insert(s.inventory).values({ shopId, branchId, productId }).onConflictDoNothing(),
        db.update(s.inventory).set({ minStock }).where(row(branchId, productId)),
      ]);
    },
  };
}
