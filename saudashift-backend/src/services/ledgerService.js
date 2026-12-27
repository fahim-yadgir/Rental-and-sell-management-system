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
    purchases: (query) => ledger.purchases(query),
    expenses: (query) => ledger.expenses(query),
    payments: (query) => ledger.payments(query),
    async supplierBalance(id) {
      const supplier = await find(s.suppliers, id, "Supplier");
      return { ...supplier, duePaise: await ledger.supplierDue(id) };
    },

    async createPurchase(key, { branchId, supplierId, items, discountPaise, taxPaise, paidPaise, method }) {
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
          id, branchId, supplierId, number: await ledger.nextNumber(),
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
      const expense = { ...values, id: crypto.randomUUID() };
      await guarded(() => ledger.createExpense(guard(key), expense, money(values.amountPaise, method, "out", "payment")));
      await log("expense.create", { expenseId: expense.id });
      return find(s.expenses, expense.id, "Expense");
    },
    async updateExpense(id, { method, ...changes }) {
      const expense = await find(s.expenses, id, "Expense");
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

    async manualPayment(key, { branchId, direction, amountPaise, method, note }) {
      await find(s.branches, branchId, "Branch");
      const values = { ...money(amountPaise, method, direction, "payment", note), id: crypto.randomUUID(), branchId, refType: "manual", refId: "" };
      // The key and the record are saved together by the repository
      await guarded(() => ledger.manual(guard(key), values));
      await log("payment.manual", { paymentId: values.id });
      return find(s.payments, values.id, "Payment");
    },
  };
}
