import * as s from "../db/schema/index.js";
import { AppError } from "../utils/http.js";

const bad = (code, message) => new AppError(409, code, message);
const missing = (what) => new AppError(404, "NOT_FOUND", `${what} not found.`);
const KNOWN = [
  [/idempotency_keys/i, "ALREADY_DONE", "This request was already processed."],
  [/RESERVED/, "RESERVED", "This stock is booked for rentals."],
  [/inventory_on_hand_ck/i, "INSUFFICIENT_STOCK", "Some of this stock is already used."],
  [/OVERPAID/, "OVERPAID", "The payment is more than the amount due."],
  [/PURCHASE_CLOSED/, "PURCHASE_CLOSED", "This purchase is cancelled."],
];
const causeOf = (error) => `${error.message} ${error.cause?.message ?? ""}`;

async function guarded(action) {
  try {
    return await action();
  } catch (error) {
    const match = KNOWN.find(([pattern]) => pattern.test(causeOf(error)));
    throw match ? bad(match[1], match[2]) : error;
  }
}

const today = () => new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata" }).format(Date.now());

// A chosen payment date is saved at midday IST, so it stays on that day
const noon = (date) => Date.parse(`${date}T12:00:00+05:30`);

export function ledgerService({ ledger, repo, user }) {
  const log = (action, meta) => repo.insert(s.activityLogs, { userId: user.id, action, meta });
  const find = async (table, id, what) => {
    const row = await repo.get(table, id);
    if (!row) throw missing(what);
    return row;
  };
  const money = (amountPaise, method, direction, kind, note = "") => ({
    amountPaise, method, direction, kind, note, collectedBy: user.id,
    // Cash received by staff waits for the owner to confirm it
    verifiedAt: user.role === "staff" && method === "cash" && direction === "in" ? null : Date.now(),
  });
  const guard = (key) => ({ userId: user.id, key });

  const purchase = async (id) => {
    const row = await find(s.purchases, id, "Purchase");
    return { ...row, items: await ledger.purchaseItems(id), payments: await ledger.paymentsFor("purchase", id) };
  };

  return {
    purchase,
    async purchases({ include, ...query }) {
      const rows = await ledger.purchases(query);
      if (include !== "details") return rows;
      const ids = rows.map((row) => row.id);
      const [items, payments] = await Promise.all([ledger.itemsFor(ids), ledger.purchasePaymentsFor(ids)]);
      return rows.map((row) => ({
        ...row,
        items: items.filter((item) => item.purchaseId === row.id),
        payments: payments.filter((p) => p.refId === row.id),
      }));
    },
    purchaseSummary: (query) => ledger.purchaseSummary(query),
    expenseSummary: (query) => ledger.expenseSummary(query),
    expenses: (query) => ledger.expenses(query),
    payments: (query) => ledger.payments(query),
    async supplierBalance(id) {
      const supplier = await find(s.suppliers, id, "Supplier");
      return { ...supplier, duePaise: await ledger.supplierDue(id) };
    },

    async createPurchase(key, { branchId, supplierId, items, discountPaise, taxPaise, paidPaise, method, date = today() }) {
      await find(s.branches, branchId, "Branch");
      await find(s.suppliers, supplierId, "Supplier");
      const found = await ledger.productsByIds(items.map((i) => i.productId));
      if (found.length !== items.length) throw missing("Product");

      const subtotalPaise = items.reduce((sum, i) => sum + i.quantity * i.costPaise, 0);
      if (discountPaise > subtotalPaise) throw bad("BAD_DISCOUNT", "The discount is more than the bill.");
      const totalPaise = subtotalPaise - discountPaise + taxPaise;
      if (paidPaise > totalPaise) throw bad("OVERPAID", "The payment is more than the amount due.");

      const id = crypto.randomUUID();
      const lines = items.map(({ productId, quantity, costPaise }) => ({ productId, quantity, pricePaise: costPaise }));
      for (let attempt = 1; ; attempt++) {
        const bill = {
          id, branchId, supplierId, date, number: await ledger.nextNumber(),
          subtotalPaise, discountPaise, taxPaise, totalPaise, paidPaise, status: "received",
        };
        try {
          const paid = paidPaise ? money(paidPaise, method, "out", "supplier") : null;
          await guarded(() => ledger.createPurchase({ guard: guard(key), purchase: bill, items: lines, paid }));
          break;
        } catch (error) {
          if (!/purchases\.number|UNIQUE constraint failed: purchases/i.test(causeOf(error)) || attempt >= 3) throw error;
        }
      }
      await log("purchase.create", { purchaseId: id });
      return purchase(id);
    },
    async paySupplier(key, id, { amountPaise, method }) {
      const row = await find(s.purchases, id, "Purchase");
      await guarded(() => ledger.paySupplier({ guard: guard(key), purchase: row, paid: money(amountPaise, method, "out", "supplier") }));
      await log("purchase.payment", { purchaseId: id, amountPaise });
      return purchase(id);
    },
    // Settles the oldest unpaid bills first
    async paySupplierTotal(key, supplierId, { amountPaise, method }) {
      await find(s.suppliers, supplierId, "Supplier");
      const bills = await ledger.unpaidPurchases(supplierId);
      const due = bills.reduce((sum, b) => sum + b.totalPaise - b.paidPaise, 0);
      if (amountPaise > due) throw bad("OVERPAID", "The payment is more than the amount due.");
      let left = amountPaise;
      const parts = [];
      for (const purchase of bills) {
        if (!left) break;
        const part = Math.min(left, purchase.totalPaise - purchase.paidPaise);
        left -= part;
        parts.push({ purchase, paid: money(part, method, "out", "supplier") });
      }
      await guarded(() => ledger.paySupplierBills({ guard: guard(key), parts }));
      await log("supplier.payment", { supplierId, amountPaise });
      return { duePaise: due - amountPaise };
    },
    async cancelPurchase(key, id, { refundMethod }) {
      const row = await purchase(id);
      if (row.status === "cancelled") throw bad("PURCHASE_CLOSED", "This purchase is cancelled.");
      const refund = row.paidPaise ? money(row.paidPaise, refundMethod, "in", "refund") : null;
      await guarded(() => ledger.cancelPurchase({ guard: guard(key), purchase: row, items: row.items, refund }));
      await log("purchase.cancel", { purchaseId: id });
      return purchase(id);
    },

    async createExpense(key, { method, ...values }) {
      await find(s.branches, values.branchId, "Branch");
      if (values.productId) await find(s.products, values.productId, "Product");
      const expense = { ...values, id: crypto.randomUUID() };
      await guarded(() => ledger.createExpense(guard(key), expense, money(values.amountPaise, method, "out", "payment")));
      await log("expense.create", { expenseId: expense.id });
      return find(s.expenses, expense.id, "Expense");
    },
    async updateExpense(id, { method, ...changes }) {
      const expense = await find(s.expenses, id, "Expense");
      if (changes.productId) await find(s.products, changes.productId, "Product");
      const paymentChanges = {
        ...(changes.amountPaise !== undefined && { amountPaise: changes.amountPaise }),
        ...(method && { method }),
      };
      await ledger.updateExpense(expense, changes, paymentChanges);
      await log("expense.update", { expenseId: id, before: expense.amountPaise, after: changes.amountPaise });
      return find(s.expenses, id, "Expense");
    },
    async deleteExpense(id) {
      const expense = await find(s.expenses, id, "Expense");
      await ledger.deleteExpense(id);
      await log("expense.delete", { expenseId: id, amountPaise: expense.amountPaise });
      return { deleted: true };
    },

    async updatePayment(id, { notes, date, ...changes }) {
      const [row] = await ledger.updateManual(id, {
        ...changes, ...(notes !== undefined && { note: notes }), ...(date && { createdAt: noon(date) }),
      });
      if (!row) throw missing("Manual payment");
      await log("payment.update", { paymentId: id });
      return row;
    },
    async deletePayment(id) {
      const [row] = await ledger.deleteManual(id);
      if (!row) throw missing("Manual payment");
      await log("payment.delete", { paymentId: id, amountPaise: row.amountPaise });
      return { deleted: true };
    },

    async manualPayment(key, { branchId, direction, amountPaise, method, kind, party, reference, notes, date }) {
      await find(s.branches, branchId, "Branch");
      const values = {
        ...money(amountPaise, method, direction, kind, notes), id: crypto.randomUUID(), branchId, party, reference,
        refType: "manual", refId: "", ...(date && { createdAt: noon(date) }),
      };
      // The key and the record are saved together by the repository
      await guarded(() => ledger.manual(guard(key), values));
      await log("payment.manual", { paymentId: values.id });
      return find(s.payments, values.id, "Payment");
    },
  };
}