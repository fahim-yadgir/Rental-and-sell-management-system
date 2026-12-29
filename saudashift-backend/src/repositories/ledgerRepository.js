import { and, count, getTableColumns, desc, eq, gte, inArray, isNull, like, lt, lte, or, ne, sql } from "drizzle-orm";
import * as s from "../db/schema/index.js";
import { onceOnly, stockChange } from "./stockStatements.js";

// Purchases, expenses and payment records of one shop
export function ledgerRepository(db, { shopId, branchIds = null }) {
  const mine = (table, ...extra) => and(eq(table.shopId, shopId), ...extra);
  const inBranches = (table) => (branchIds ? inArray(table.branchId, branchIds) : undefined);
  const payment = (values) => db.insert(s.payments).values({ shopId, ...values });
  // Which bills a Purchases page request is about
  const purchaseFilter = ({ search = "", status = "all", from, to }) => {
    const t = s.purchases;
    const text = `%${search}%`;
    const day = sql`coalesce(nullif(${t.date}, ''), date(${t.createdAt} / 1000, 'unixepoch'))`;
    const open = ne(t.status, "cancelled");
    const byStatus = {
      paid: and(open, sql`${t.paidPaise} >= ${t.totalPaise}`),
      partial: and(open, sql`${t.paidPaise} > 0 and ${t.paidPaise} < ${t.totalPaise}`),
      pending: and(open, sql`${t.paidPaise} = 0 and ${t.totalPaise} > 0`),
      cancelled: eq(t.status, "cancelled"),
    };
    return and(
      eq(t.shopId, shopId), inBranches(t),
      search ? or(like(t.number, text), inArray(t.supplierId, db.select({ id: s.suppliers.id }).from(s.suppliers)
        .where(and(eq(s.suppliers.shopId, shopId), or(like(s.suppliers.name, text), like(s.suppliers.phone, text)))))) : undefined,
      byStatus[status],
      from ? sql`${day} >= ${from}` : undefined,
      to ? sql`${day} <= ${to}` : undefined,
    );
  };
  // Which records an Expenses page request is about
  const expenseFilter = ({ search = "", category, method, from, to }) => {
    const t = s.expenses;
    const text = `%${search}%`;
    const shortId = `${search.replace(/^exp-/i, "")}%`; // the screen shows EXP- and the start of the id
    return and(
      eq(t.shopId, shopId), inBranches(t),
      search ? or(like(t.title, text), like(t.category, text), like(t.id, shortId)) : undefined,
      category ? eq(t.category, category) : undefined,
      method ? inArray(t.id, db.select({ id: s.payments.refId }).from(s.payments)
        .where(mine(s.payments, eq(s.payments.refType, "expense"), eq(s.payments.method, method)))) : undefined,
      from ? gte(t.date, from) : undefined,
      to ? lte(t.date, to) : undefined,
    );
  };
  const purchaseRow = (id) => mine(s.purchases, eq(s.purchases.id, id));
  const expensePayment = (id) => mine(s.payments, eq(s.payments.refType, "expense"), eq(s.payments.refId, id));
  const lines = (filter) => db.select({ ...getTableColumns(s.purchaseItems), productName: s.products.name }).from(s.purchaseItems)
    .leftJoin(s.products, and(eq(s.products.id, s.purchaseItems.productId), eq(s.products.shopId, shopId)))
    .where(mine(s.purchaseItems, filter));
  // The Products page shows the latest cost price, kept in the product's extra fields
  const setCost = (productId, cost) => db.update(s.products)
    .set({ extra: sql`json_set(coalesce(${s.products.extra}, '{}'), '$.purchasePricePaise', ${cost})` })
    .where(mine(s.products, eq(s.products.id, productId)));
  // Names the person, the bill and the staff member behind each payment
  const describe = (filter) => {
    const bill = (table, refType) => and(eq(s.payments.refType, refType), eq(table.id, s.payments.refId), eq(table.shopId, shopId));
    const contact = (table, id) => and(eq(table.id, id), eq(table.shopId, shopId));
    return db.select({
      ...getTableColumns(s.payments),
      billNumber: sql`coalesce(${s.sales.number}, ${s.rentals.number}, ${s.purchases.number})`.as("bill_number"),
      customerName: sql`${s.customers.name}`.as("customer_name"), customerPhone: sql`${s.customers.phone}`.as("customer_phone"),
      supplierName: sql`${s.suppliers.name}`.as("supplier_name"), supplierPhone: sql`${s.suppliers.phone}`.as("supplier_phone"),
      expenseTitle: s.expenses.title, expenseCategory: s.expenses.category, expenseDate: sql`${s.expenses.date}`.as("expense_date"),
      collectorName: sql`${s.users.name}`.as("collector_name"), collectorRole: s.users.role,
    }).from(s.payments)
      .leftJoin(s.sales, bill(s.sales, "sale"))
      .leftJoin(s.rentals, bill(s.rentals, "rental"))
      .leftJoin(s.purchases, bill(s.purchases, "purchase"))
      .leftJoin(s.expenses, bill(s.expenses, "expense"))
      .leftJoin(s.customers, contact(s.customers, sql`coalesce(${s.sales.customerId}, ${s.rentals.customerId})`))
      .leftJoin(s.suppliers, contact(s.suppliers, s.purchases.supplierId))
      .leftJoin(s.users, eq(s.users.id, s.payments.collectedBy))
      .where(filter);
  };
  const manualRow = (id) => mine(s.payments, eq(s.payments.id, id), eq(s.payments.refType, "manual"), inBranches(s.payments));
  const istStart = (date) => Date.parse(`${date}T00:00:00+05:30`);

  return {
    manual: (guard, values) => db.batch([onceOnly(db, shopId, guard), payment(values)]),
    updateManual: (id, changes) => db.update(s.payments).set(changes).where(manualRow(id)).returning(),
    deleteManual: (id) => db.delete(s.payments).where(manualRow(id)).returning(),
    productsByIds: (ids) => db.select().from(s.products).where(mine(s.products, inArray(s.products.id, ids))),
    async nextNumber() {
      const [row] = await db.select({ n: count() }).from(s.purchases).where(mine(s.purchases));
      return `P-${String(row.n + 1).padStart(6, "0")}`;
    },
    async purchaseSummary({ search, status, from, to }) {
      const t = s.purchases;
      const dated = purchaseFilter({ from, to });
      const [[totals], [matched], [all], methods] = await Promise.all([
        db.select({
          bills: count(),
          paidBills: sql`coalesce(sum(${t.status} != 'cancelled' and ${t.paidPaise} >= ${t.totalPaise}), 0)`,
          totalPaise: sql`coalesce(sum(${t.totalPaise}), 0)`,
          paidPaise: sql`coalesce(sum(${t.paidPaise}), 0)`,
        }).from(t).where(dated),
        db.select({ n: count() }).from(t).where(purchaseFilter({ search, status, from, to })),
        db.select({ n: count() }).from(t).where(purchaseFilter({})),
        db.select({ method: s.payments.method, paise: sql`sum(${s.payments.amountPaise})` }).from(s.payments)
          .where(mine(s.payments, eq(s.payments.refType, "purchase"), eq(s.payments.direction, "out"),
            inArray(s.payments.refId, db.select({ id: t.id }).from(t).where(dated))))
          .groupBy(s.payments.method),
      ]);
      return { ...totals, matched: matched.n, all: all.n, methods: Object.fromEntries(methods.map((m) => [m.method, m.paise])) };
    },
    purchases: ({ limit, offset, ...filter }) => db.select().from(s.purchases).where(purchaseFilter(filter))
      .orderBy(desc(s.purchases.date), desc(s.purchases.createdAt)).limit(limit).offset(offset),
    purchaseItems: (id) => lines(eq(s.purchaseItems.purchaseId, id)),
    itemsFor: (ids) => (ids.length ? lines(inArray(s.purchaseItems.purchaseId, ids)) : []),
    purchasePaymentsFor: (ids) => (ids.length ? db.select().from(s.payments)
      .where(mine(s.payments, eq(s.payments.refType, "purchase"), inArray(s.payments.refId, ids))) : []),
    paymentsFor: (refType, refId) => db.select().from(s.payments)
      .where(mine(s.payments, eq(s.payments.refType, refType), eq(s.payments.refId, refId))),
    async supplierDue(supplierId) {
      const [row] = await db.select({ due: sql`coalesce(sum(${s.purchases.totalPaise} - ${s.purchases.paidPaise}), 0)` })
        .from(s.purchases).where(mine(s.purchases, eq(s.purchases.supplierId, supplierId), inBranches(s.purchases)));
      return row.due;
    },

    createPurchase({ guard, purchase, items, paid }) {
      const { id, branchId } = purchase;
      return db.batch([
        onceOnly(db, shopId, guard),
        db.insert(s.purchases).values({ ...purchase, shopId }),
        ...items.map((item) => db.insert(s.purchaseItems).values({ ...item, shopId, purchaseId: id })),
        ...items.flatMap((item) => stockChange(db, shopId, { branchId, productId: item.productId, by: item.quantity, reason: "purchase", refId: id })),
        ...items.map((item) => setCost(item.productId, item.pricePaise)),
        ...(paid ? [payment({ ...paid, branchId, refType: "purchase", refId: id })] : []),
      ]);
    },
    paySupplier: ({ guard, purchase, paid }) => db.batch([
      onceOnly(db, shopId, guard),
      db.update(s.purchases).set({ paidPaise: sql`${s.purchases.paidPaise} + ${paid.amountPaise}` }).where(purchaseRow(purchase.id)),
      payment({ ...paid, branchId: purchase.branchId, refType: "purchase", refId: purchase.id }),
    ]),
    unpaidPurchases: (supplierId) => db.select().from(s.purchases)
      .where(mine(s.purchases, eq(s.purchases.supplierId, supplierId), ne(s.purchases.status, "cancelled"),
        sql`${s.purchases.totalPaise} > ${s.purchases.paidPaise}`, inBranches(s.purchases)))
      .orderBy(s.purchases.date, s.purchases.createdAt, s.purchases.number),
    // One payment spread over several bills, saved together or not at all
    paySupplierBills: ({ guard, parts }) => db.batch([
      onceOnly(db, shopId, guard),
      ...parts.flatMap(({ purchase, paid }) => [
        db.update(s.purchases).set({ paidPaise: sql`${s.purchases.paidPaise} + ${paid.amountPaise}` }).where(purchaseRow(purchase.id)),
        payment({ ...paid, branchId: purchase.branchId, refType: "purchase", refId: purchase.id }),
      ]),
    ]),
    // Removing stock fails if it has been sold or booked
    cancelPurchase: ({ guard, purchase, items, refund }) => db.batch([
      onceOnly(db, shopId, guard),
      db.update(s.purchases).set({ status: "cancelled", totalPaise: 0, paidPaise: 0 }).where(purchaseRow(purchase.id)),
      ...items.flatMap((item) => stockChange(db, shopId, { branchId: purchase.branchId, productId: item.productId, by: -item.quantity, reason: "purchase_cancel", refId: purchase.id })),
      // Go back to the cost on the newest purchase that still stands, if there is one
      ...items.map((item) => setCost(item.productId, sql`coalesce((SELECT i.price_paise FROM purchase_items i JOIN purchases p ON p.id = i.purchase_id
        WHERE i.product_id = ${item.productId} AND i.shop_id = ${shopId} AND p.status != 'cancelled'
        ORDER BY p.date DESC, p.created_at DESC LIMIT 1), json_extract(extra, '$.purchasePricePaise'), 0)`)),
      ...(refund ? [payment({ ...refund, branchId: purchase.branchId, refType: "purchase", refId: purchase.id })] : []),
    ]),

    async expenseSummary({ search, category, method, from, to }) {
      const t = s.expenses;
      const dated = expenseFilter({ method, from, to });
      const every = expenseFilter({});
      const [[totals], [matched], [all], categories, methods, products] = await Promise.all([
        db.select({
          bills: count(), totalPaise: sql`coalesce(sum(${t.amountPaise}), 0)`, highestPaise: sql`coalesce(max(${t.amountPaise}), 0)`,
        }).from(t).where(dated),
        db.select({ n: count() }).from(t).where(expenseFilter({ search, category, method, from, to })),
        db.select({ n: count() }).from(t).where(every),
        db.selectDistinct({ category: t.category }).from(t).where(every),
        db.selectDistinct({ method: s.payments.method }).from(s.payments).where(mine(s.payments, eq(s.payments.refType, "expense"))),
        db.select({ productId: t.productId, paise: sql`sum(${t.amountPaise})` }).from(t).where(every).groupBy(t.productId),
      ]);
      return {
        ...totals, matched: matched.n, all: all.n, categories: categories.map((r) => r.category), methods: methods.map((r) => r.method),
        products: Object.fromEntries(products.filter((r) => r.productId).map((r) => [r.productId, r.paise])),
      };
    },
    expenses: ({ limit, offset, ...filter }) => db.select({
      ...getTableColumns(s.expenses),
      method: sql`(select method from payments where shop_id = ${shopId} and ref_type = 'expense' and ref_id = "expenses"."id" limit 1)`,
    }).from(s.expenses).where(expenseFilter(filter))
      .orderBy(desc(s.expenses.date), desc(s.expenses.createdAt)).limit(limit).offset(offset),
    createExpense: (guard, expense, paid) => db.batch([
      onceOnly(db, shopId, guard),
      db.insert(s.expenses).values({ ...expense, shopId }),
      payment({ ...paid, branchId: expense.branchId, refType: "expense", refId: expense.id }),
    ]),
    updateExpense({ id }, changes, paymentChanges) {
      const queries = [];
      if (Object.keys(changes).length) queries.push(db.update(s.expenses).set(changes).where(mine(s.expenses, eq(s.expenses.id, id))));
      if (Object.keys(paymentChanges).length) queries.push(db.update(s.payments).set(paymentChanges).where(expensePayment(id)));
      return db.batch(queries);
    },
    deleteExpense: (id) => db.batch([
      db.delete(s.payments).where(expensePayment(id)),
      db.delete(s.expenses).where(mine(s.expenses, eq(s.expenses.id, id))),
    ]),

    async payments({ from, to, method, direction, refType, unverified, include, limit, offset }) {
      const filter = mine(s.payments, inBranches(s.payments),
        from ? gte(s.payments.createdAt, istStart(from)) : undefined,
        to ? lt(s.payments.createdAt, istStart(to) + 86_400_000) : undefined,
        method ? eq(s.payments.method, method) : undefined,
        direction ? eq(s.payments.direction, direction) : undefined,
        refType ? eq(s.payments.refType, refType) : undefined,
        unverified ? isNull(s.payments.verifiedAt) : undefined);
      const rows = include === "details" ? describe(filter) : db.select().from(s.payments).where(filter);
      const items = await rows.orderBy(desc(s.payments.createdAt)).limit(limit).offset(offset);
      // A deposit used to pay a bill moves no money, so it is left out of the totals
      const totals = await db.select({ direction: s.payments.direction, method: s.payments.method, paise: sql`sum(${s.payments.amountPaise})` })
        .from(s.payments).where(and(filter, ne(s.payments.method, "deposit"))).groupBy(s.payments.direction, s.payments.method);
      return { items, totals };
    },
  };
}