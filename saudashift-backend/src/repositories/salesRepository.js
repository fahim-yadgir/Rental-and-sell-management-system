import { and, getTableColumns, count, desc, eq, inArray, like, ne, or, sql } from "drizzle-orm";
import * as s from "../db/schema/index.js";
import { onceOnly, stockChange } from "./stockStatements.js";

// Sales, payments and contact look-ups of one shop
export function salesRepository(db, { shopId, branchIds = null }) {
  const mine = (table, ...extra) => and(eq(table.shopId, shopId), ...extra);
  const inBranches = (table) => (branchIds ? inArray(table.branchId, branchIds) : undefined);
  const saleRow = (id) => mine(s.sales, eq(s.sales.id, id));
  // Lines carry the product name, so staff without product access can still read bills
  const lines = (filter) => db.select({ ...getTableColumns(s.saleItems), productName: s.products.name }).from(s.saleItems)
    .leftJoin(s.products, and(eq(s.products.id, s.saleItems.productId), eq(s.products.shopId, shopId)))
    .where(mine(s.saleItems, filter));
  const payment = (values) => db.insert(s.payments).values({ shopId, refType: "sale", ...values });

  return {
    contacts(table, { search, limit, offset }) {
      const term = `%${search}%`;
      return db.select().from(table)
        .where(mine(table, search ? or(like(table.name, term), like(table.phone, term), like(table.email, term)) : undefined))
        .orderBy(desc(table.createdAt)).limit(limit).offset(offset);
    },
    // Purchase figures per supplier; cancelled bills are left out
    supplierTotals: (ids) => ids.length ? db.select({
      supplierId: s.purchases.supplierId, purchaseCount: sql`count(*)`,
      totalPaise: sql`sum(${s.purchases.totalPaise})`, paidPaise: sql`sum(${s.purchases.paidPaise})`,
    }).from(s.purchases)
      .where(mine(s.purchases, inArray(s.purchases.supplierId, ids), ne(s.purchases.status, "cancelled"), inBranches(s.purchases)))
      .groupBy(s.purchases.supplierId) : [],
    // Orders, spending and dues per customer. Rental deposits are not counted.
    async customerTotals(ids) {
      if (!ids.length) return [];
      const totals = (table) => db.select({
        customerId: table.customerId, orders: sql`count(*)`,
        spent: sql`sum(${table.totalPaise})`, due: sql`sum(max(${table.totalPaise} - ${table.paidPaise}, 0))`,
      }).from(table)
        .where(mine(table, inArray(table.customerId, ids), ne(table.status, "cancelled"), inBranches(table)))
        .groupBy(table.customerId);
      return (await Promise.all([totals(s.sales), totals(s.rentals)])).flat();
    },
    async outstanding(customerId) {
      const [row] = await db.select({ due: sql`coalesce(sum(${s.sales.totalPaise} - ${s.sales.paidPaise}), 0)` })
        .from(s.sales).where(mine(s.sales, eq(s.sales.customerId, customerId), inBranches(s.sales)));
      return row.due;
    },
    activities: (customerId) => db.select().from(s.customerActivities)
      .where(mine(s.customerActivities, eq(s.customerActivities.customerId, customerId), inBranches(s.customerActivities)))
      .orderBy(desc(s.customerActivities.createdAt)).limit(50),

    list: ({ search, limit, offset }) => db.select().from(s.sales)
      .where(mine(s.sales, inBranches(s.sales), search ? like(s.sales.number, `%${search}%`) : undefined))
      .orderBy(desc(s.sales.createdAt)).limit(limit).offset(offset),
    // Lines and payments for one page of bills (at most 50), in two queries
    itemsFor: (ids) => lines(inArray(s.saleItems.saleId, ids)),
    paymentsFor: (ids) => db.select().from(s.payments)
      .where(mine(s.payments, eq(s.payments.refType, "sale"), inArray(s.payments.refId, ids))),
    items: (saleId) => lines(eq(s.saleItems.saleId, saleId)),
    payments: (saleId) => db.select().from(s.payments)
      .where(mine(s.payments, eq(s.payments.refType, "sale"), eq(s.payments.refId, saleId))),
    returns: (saleId) => db.select().from(s.saleReturns).where(mine(s.saleReturns, eq(s.saleReturns.saleId, saleId))),
    productsByIds: (ids) => db.select().from(s.products).where(mine(s.products, inArray(s.products.id, ids))),
    async nextNumber() {
      const [row] = await db.select({ n: count() }).from(s.sales).where(mine(s.sales));
      return `S-${String(row.n + 1).padStart(6, "0")}`;
    },

    // Bill, lines, stock, payment and history are saved together or not at all
    async create({ guard, sale, items, paid }) {
      const { branchId, id: saleId } = sale;
      await db.batch([
        onceOnly(db, shopId, guard),
        db.insert(s.sales).values({ ...sale, shopId }),
        ...items.map((item) => db.insert(s.saleItems).values({ ...item, saleId, shopId })),
        ...items.flatMap((item) => stockChange(db, shopId, { branchId, productId: item.productId, by: -item.quantity, reason: "sale", refId: saleId })),
        ...(paid ? [payment({ ...paid, branchId, refId: saleId })] : []),
        ...(sale.customerId ? [db.insert(s.customerActivities).values({ shopId, branchId, customerId: sale.customerId, type: "sale", note: sale.number, actorUserId: guard.userId })] : []),
      ]);
    },
    // The sales_paid_limit trigger rejects overpayment, even for two requests at once
    addPayment: ({ guard, sale, paid }) => db.batch([
      onceOnly(db, shopId, guard),
      db.update(s.sales).set({ paidPaise: sql`${s.sales.paidPaise} + ${paid.amountPaise}` }).where(saleRow(sale.id)),
      payment({ ...paid, branchId: sale.branchId, refId: sale.id }),
    ]),
    async returnItems({ guard, sale, lines, value, reason, refundMethod, status }) {
      const refundId = crypto.randomUUID();
      const { branchId, id: saleId } = sale;
      await db.batch([
        onceOnly(db, shopId, guard),
        ...lines.map((line) => db.update(s.saleItems).set({ returnedQty: sql`${s.saleItems.returnedQty} + ${line.quantity}` })
          .where(mine(s.saleItems, eq(s.saleItems.id, line.itemId)))),
        ...lines.flatMap((line) => stockChange(db, shopId, { branchId, productId: line.productId, by: line.quantity, reason: "return", refId: saleId })),
        // Money already paid above the new total is refunded, worked out inside the batch
        payment({
          id: refundId, branchId, refId: saleId, direction: "out", kind: "refund", method: refundMethod, verifiedAt: Date.now(),
          amountPaise: sql`(SELECT max(paid_paise - (total_paise - ${value}), 0) FROM sales WHERE id = ${saleId} AND shop_id = ${shopId})`,
        }),
        db.delete(s.payments).where(mine(s.payments, eq(s.payments.id, refundId), eq(s.payments.amountPaise, 0))),
        db.update(s.sales).set({
          totalPaise: sql`${s.sales.totalPaise} - ${value}`,
          paidPaise: sql`min(${s.sales.paidPaise}, ${s.sales.totalPaise} - ${value})`,
          status,
        }).where(saleRow(saleId)),
        db.insert(s.saleReturns).values({ shopId, branchId, saleId, items: lines, amountPaise: value, reason }),
      ]);
    },
    async verifyPayment(id) {
      const [row] = await db.update(s.payments).set({ verifiedAt: Date.now() })
        .where(mine(s.payments, eq(s.payments.id, id))).returning();
      return row ?? null;
    },
  };
}