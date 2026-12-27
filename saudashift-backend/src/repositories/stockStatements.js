import { and, eq, sql } from "drizzle-orm";
import * as s from "../db/schema/index.js";

// Statements for a db.batch(). CHECK(on_hand >= 0) cancels the whole batch.
export function stockChange(db, shopId, { branchId, productId, by, reason, refId = "" }) {
  return [
    db.insert(s.inventory).values({ shopId, branchId, productId }).onConflictDoNothing(),
    db.update(s.inventory).set({ onHand: sql`${s.inventory.onHand} + ${by}` })
      .where(and(eq(s.inventory.shopId, shopId), eq(s.inventory.branchId, branchId), eq(s.inventory.productId, productId))),
    db.insert(s.stockMovements).values({ shopId, branchId, productId, quantity: by, reason, refId }),
  ];
}

// A repeated key breaks a unique index, which also cancels the batch
export const onceOnly = (db, shopId, { userId, key }) =>
  db.insert(s.idempotencyKeys).values({ userId, key: `${shopId}:${key}`, requestHash: "" });
