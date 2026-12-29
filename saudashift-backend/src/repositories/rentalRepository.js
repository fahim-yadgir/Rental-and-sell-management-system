import { and, getTableColumns, desc, eq, inArray, like, sql } from "drizzle-orm";
import * as s from "../db/schema/index.js";
import { onceOnly } from "./stockStatements.js";

// Rentals of one shop. Stock stays owned while rented; triggers check availability by date.
export function rentalRepository(db, { shopId, branchIds = null }) {
  const mine = (table, ...extra) => and(eq(table.shopId, shopId), ...extra);
  const rentalRow = (id) => mine(s.rentals, eq(s.rentals.id, id));
  // Lines carry the product name, so staff without product access can still read bills
  const lines = (filter) => db.select({ ...getTableColumns(s.rentalItems), productName: s.products.name }).from(s.rentalItems)
    .leftJoin(s.products, and(eq(s.products.id, s.rentalItems.productId), eq(s.products.shopId, shopId)))
    .where(mine(s.rentalItems, filter));
  const payment = (rental, values) => db.insert(s.payments).values({ shopId, branchId: rental.branchId, refType: "rental", refId: rental.id, ...values });
  const event = (rental, type, data) => db.insert(s.rentalEvents).values({ shopId, branchId: rental.branchId, rentalId: rental.id, type, data });

  return {
    list: ({ search, limit, offset }) => db.select().from(s.rentals)
      .where(mine(s.rentals, branchIds ? inArray(s.rentals.branchId, branchIds) : undefined, search ? like(s.rentals.number, `%${search}%`) : undefined))
      .orderBy(desc(s.rentals.createdAt)).limit(limit).offset(offset),
    // Lines and payments for one page of bookings (at most 50), in two queries
    itemsFor: (ids) => lines(inArray(s.rentalItems.rentalId, ids)),
    paymentsFor: (ids) => db.select().from(s.payments)
      .where(mine(s.payments, eq(s.payments.refType, "rental"), inArray(s.payments.refId, ids))),
    items: (rentalId) => lines(eq(s.rentalItems.rentalId, rentalId)),
    payments: (rentalId) => db.select().from(s.payments).where(mine(s.payments, eq(s.payments.refType, "rental"), eq(s.payments.refId, rentalId))),
    events: (rentalId) => db.select().from(s.rentalEvents).where(mine(s.rentalEvents, eq(s.rentalEvents.rentalId, rentalId))),
    productsByIds: (ids) => db.select().from(s.products).where(mine(s.products, inArray(s.products.id, ids))),
    async nextNumber() {
      // Highest number used, so deleting a rental cannot cause a clash
      const [row] = await db.select({ last: sql`max(${s.rentals.number})` }).from(s.rentals).where(mine(s.rentals));
      return `R-${String(Number(row.last?.slice(2) ?? 0) + 1).padStart(6, "0")}`;
    },

    create: ({ guard, rental, items, payments }) => db.batch([
      onceOnly(db, shopId, guard),
      db.insert(s.rentals).values({ ...rental, shopId }),
      ...items.map((item) => db.insert(s.rentalItems).values({ ...item, shopId, rentalId: rental.id })),
      ...payments.map((values) => payment(rental, values)),
      db.insert(s.customerActivities).values({ shopId, branchId: rental.branchId, customerId: rental.customerId, type: "rental", note: rental.number, actorUserId: guard.userId }),
    ]),
    // Old lines go first, so the new ones are checked against free stock
    update: ({ guard, rental, changes, items, payments }) => db.batch([
      onceOnly(db, shopId, guard),
      db.delete(s.rentalItems).where(mine(s.rentalItems, eq(s.rentalItems.rentalId, rental.id))),
      db.update(s.rentals).set(changes).where(rentalRow(rental.id)),
      ...items.map((item) => db.insert(s.rentalItems).values({ ...item, shopId, rentalId: rental.id })),
      ...payments.map((values) => payment(rental, values)),
      event(rental, "edit", { before: { dueDate: rental.dueDate, totalPaise: rental.totalPaise }, after: changes.totalPaise }),
    ]),
    remove: (rental) => db.batch([
      db.delete(s.payments).where(mine(s.payments, eq(s.payments.refType, "rental"), eq(s.payments.refId, rental.id))),
      db.delete(s.rentalEvents).where(mine(s.rentalEvents, eq(s.rentalEvents.rentalId, rental.id))),
      db.delete(s.rentalItems).where(mine(s.rentalItems, eq(s.rentalItems.rentalId, rental.id))),
      db.delete(s.rentals).where(rentalRow(rental.id)),
    ]),
    addPayment: ({ guard, rental, values }) => db.batch([
      onceOnly(db, shopId, guard),
      ...(values.kind === "payment"
        ? [db.update(s.rentals).set({ paidPaise: sql`${s.rentals.paidPaise} + ${values.amountPaise}` }).where(rentalRow(rental.id))]
        : []),
      payment(rental, values),
    ]),
    extend: ({ guard, rental, dueDate, extraSubtotal, extraTax, extraTotal }) => db.batch([
      onceOnly(db, shopId, guard),
      db.update(s.rentals).set({
        dueDate,
        subtotalPaise: sql`${s.rentals.subtotalPaise} + ${extraSubtotal}`,
        taxPaise: sql`${s.rentals.taxPaise} + ${extraTax}`,
        totalPaise: sql`${s.rentals.totalPaise} + ${extraTotal}`,
      }).where(rentalRow(rental.id)),
      event(rental, "extension", { from: rental.dueDate, to: dueDate, amountPaise: extraTotal }),
    ]),
    // `changes` are the new rental columns; `payments` settle money and deposit
    returnItems: ({ guard, rental, lines, changes, payments, type }) => db.batch([
      onceOnly(db, shopId, guard),
      // Touching the status first makes a closed rental fail the whole batch
      db.update(s.rentals).set(changes).where(rentalRow(rental.id)),
      ...lines.map((line) => db.update(s.rentalItems).set({ returnedQty: sql`${s.rentalItems.returnedQty} + ${line.quantity}` })
        .where(mine(s.rentalItems, eq(s.rentalItems.id, line.itemId)))),
      ...payments.map((values) => payment(rental, values)),
      event(rental, type, { items: lines }),
    ]),
  };
}