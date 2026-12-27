import { and, eq, gt, inArray, lte, sql } from "drizzle-orm";
import * as s from "../db/schema/index.js";

// Records that need attention, for one shop (staff: only their branches)
export function alertRepository(db, { shopId, branchIds = null }) {
  const mine = (table, ...extra) => and(eq(table.shopId, shopId), ...extra);
  const inBranches = (table) => (branchIds ? inArray(table.branchId, branchIds) : undefined);
  const customer = (table) => and(eq(s.customers.id, table.customerId), eq(s.customers.shopId, shopId));
  const stock = () => db.select({
    id: s.products.id, branchId: s.inventory.branchId, name: s.products.name, code: s.products.code,
    expiryDate: s.products.expiryDate, onHand: s.inventory.onHand, minStock: s.inventory.minStock,
  }).from(s.inventory).innerJoin(s.products, and(eq(s.inventory.productId, s.products.id), eq(s.products.shopId, shopId)));
  const product = (...extra) => mine(s.inventory, eq(s.products.status, "active"), inBranches(s.inventory), ...extra);

  // Bills of one kind that still have money to collect
  const unpaid = (table) => db.select({ number: table.number, total: table.totalPaise, paid: table.paidPaise, customer: s.customers.name })
    .from(table).leftJoin(s.customers, customer(table))
    .where(mine(table, inBranches(table), gt(table.totalPaise, table.paidPaise)))
    .limit(100);

  return {
    dueRentals: (until) => db.select({ number: s.rentals.number, startDate: s.rentals.startDate, dueDate: s.rentals.dueDate, customer: s.customers.name })
      .from(s.rentals).leftJoin(s.customers, customer(s.rentals))
      .where(mine(s.rentals, inBranches(s.rentals), eq(s.rentals.status, "active"), lte(s.rentals.dueDate, until)))
      .orderBy(s.rentals.dueDate).limit(100),
    lowStock: () => stock().where(product(lte(s.inventory.onHand, s.inventory.minStock))).limit(100),
    expiring: (until) => stock().where(product(gt(s.inventory.onHand, 0), sql`${s.products.expiryDate} != ''`, lte(s.products.expiryDate, until))).limit(100),
    unpaidSales: () => unpaid(s.sales),
    unpaidRentals: () => unpaid(s.rentals),
  };
}