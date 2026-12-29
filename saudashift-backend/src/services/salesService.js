import * as s from "../db/schema/index.js";
import { AppError } from "../utils/http.js";

const missing = (what) => new AppError(404, "NOT_FOUND", `${what} not found.`);
const bad = (code, message) => new AppError(409, code, message);
const KNOWN = [
  [/idempotency_keys/i, "ALREADY_DONE", "This request was already processed."],
  [/inventory_on_hand_ck/i, "INSUFFICIENT_STOCK", "Not enough stock in this branch."],
  [/RESERVED/i, "RESERVED", "This stock is booked for rentals."],
  [/OVERPAID/i, "OVERPAID", "The payment is more than the amount due."],
  [/OVER_RETURN/i, "OVER_RETURN", "You cannot return more than was sold."],
];

async function guarded(action) {
  try {
    return await action();
  } catch (error) {
    const cause = `${error.message} ${error.cause?.message ?? ""}`;
    // D1 reports the column for some unique errors, and the check name for CHECK errors
    const match = KNOWN.find(([pattern]) => pattern.test(cause));
    throw match ? bad(match[1], match[2]) : error;
  }
}

export function salesService({ sales, repo, shops, user, tenant }) {
  const log = (action, meta) => repo.insert(s.activityLogs, { userId: user.id, action, meta });
  const find = async (table, id, what) => {
    const row = await repo.get(table, id);
    if (!row) throw missing(what);
    return row;
  };
  const allowed = (action) => user.role === "owner" || tenant.permissions?.sales?.[action] === true;
  // Cash taken by staff stays unverified until the owner receives it
  const received = (amountPaise, method) => ({
    amountPaise, method, direction: "in", kind: "payment", collectedBy: user.id,
    verifiedAt: user.role === "staff" && method === "cash" ? null : Date.now(),
  });
  const taxSettings = async () => (await shops.byId(tenant.shopId)).settings?.tax ?? { enabled: false, rateBp: 0, included: false };

  const get = async (id) => {
    const sale = await find(s.sales, id, "Sale");
    return { ...sale, items: await sales.items(id), payments: await sales.payments(id), returns: await sales.returns(id) };
  };

  return {
    get,
    async list({ include, ...query }) {
      const rows = await sales.list(query);
      if (include !== "details" || !rows.length) return rows;
      const ids = rows.map((row) => row.id);
      const [items, payments] = await Promise.all([sales.itemsFor(ids), sales.paymentsFor(ids)]);
      return rows.map((row) => ({
        ...row,
        items: items.filter((item) => item.saleId === row.id),
        payments: payments.filter((payment) => payment.refId === row.id),
      }));
    },
    summary: (query) => sales.summary(query),
    taxSettings,
    async saveTax(tax) {
      const shop = await shops.byId(tenant.shopId);
      await shops.update(tenant.shopId, { settings: { ...shop.settings, tax } });
      await log("tax.update", tax);
      return tax;
    },

    // Prices and totals come from the database, never from the browser
    async create(key, { branchId, customerId, items, discountPaise, paidPaise, method, tax: billTax }) {
      await find(s.branches, branchId, "Branch");
      if (customerId) await find(s.customers, customerId, "Customer");
      const found = await sales.productsByIds(items.map((i) => i.productId));
      const lines = items.map(({ productId, quantity }) => {
        const product = found.find((p) => p.id === productId);
        if (!product) throw missing("Product");
        if (product.status !== "active" || product.type === "rent") throw bad("NOT_FOR_SALE", `${product.name} is not for sale.`);
        return { productId, quantity, pricePaise: product.salePricePaise };
      });

      const subtotalPaise = lines.reduce((sum, l) => sum + l.quantity * l.pricePaise, 0);
      if (discountPaise > subtotalPaise) throw bad("BAD_DISCOUNT", "The discount is more than the bill.");
      const net = subtotalPaise - discountPaise;
      const tax = (user.role === "owner" && billTax) || (await taxSettings());
      const rate = tax.enabled ? tax.rateBp : 0;
      const taxPaise = Math.round((net * rate) / (tax.included ? 10_000 + rate : 10_000));
      const totalPaise = tax.included ? net : net + taxPaise;
      if (paidPaise > totalPaise) throw bad("OVERPAID", "The payment is more than the amount due.");
      if (paidPaise > 0 && !allowed("collectPayment")) throw new AppError(403, "FORBIDDEN", "You cannot collect payments.");

      const id = crypto.randomUUID();
      for (let attempt = 1; ; attempt++) {
        const sale = {
          id, branchId, customerId: customerId ?? null, number: await sales.nextNumber(),
          subtotalPaise, discountPaise, taxPaise, totalPaise, paidPaise, status: "completed",
        };
        try {
          await guarded(() => sales.create({ guard: { userId: user.id, key }, sale, items: lines, paid: paidPaise ? received(paidPaise, method) : null }));
          break;
        } catch (error) {
          // Two bills at the same moment can pick the same number
          const clash = /sales\.number|UNIQUE constraint failed: sales/i.test(`${error.message} ${error.cause?.message ?? ""}`);
          if (!clash || attempt >= 3) throw error;
        }
      }
      await log("sale.create", { saleId: id });
      return get(id);
    },
    async pay(key, id, { amountPaise, method }) {
      const sale = await find(s.sales, id, "Sale");
      await guarded(() => sales.addPayment({ guard: { userId: user.id, key }, sale, paid: received(amountPaise, method) }));
      await log("sale.payment", { saleId: id, amountPaise });
      return get(id);
    },
    async returnItems(key, id, { items, reason, refundMethod }) {
      const sale = await get(id);
      const lines = items.map(({ productId, quantity }) => {
        const item = sale.items.find((i) => i.productId === productId);
        if (!item || quantity > item.quantity - item.returnedQty) throw bad("OVER_RETURN", "You cannot return more than was sold.");
        return { itemId: item.id, productId, quantity, pricePaise: item.pricePaise };
      });
      // Discount and tax are shared in proportion; the last return takes any rounding remainder
      const originalTotal = sale.totalPaise + sale.returns.reduce((sum, r) => sum + r.amountPaise, 0);
      const gross = lines.reduce((sum, l) => sum + l.quantity * l.pricePaise, 0);
      const left = sale.items.reduce((sum, i) => sum + i.quantity - i.returnedQty, 0);
      const all = left === lines.reduce((sum, l) => sum + l.quantity, 0);
      const value = all || !sale.subtotalPaise ? sale.totalPaise : Math.min(sale.totalPaise, Math.round((originalTotal * gross) / sale.subtotalPaise));

      await guarded(() => sales.returnItems({ guard: { userId: user.id, key }, sale, lines, value, reason, refundMethod, status: all ? "returned" : "completed" }));
      await log("sale.return", { saleId: id, value });
      return get(id);
    },
    async verifyPayment(id) {
      const payment = await sales.verifyPayment(id);
      if (!payment) throw missing("Payment");
      await log("payment.verify", { paymentId: id });
      return payment;
    },

    customerSummary: (query) => sales.customerSummary(query),
    async contacts(table, query) {
      const rows = await sales.contacts(table, query);
      if (table === s.customers) {
        const totals = await sales.customerTotals(rows.map((row) => row.id));
        return rows.map((row) => {
          const own = totals.filter((t) => t.customerId === row.id);
          const sum = (field) => own.reduce((value, t) => value + t[field], 0);
          return { ...row, orderCount: sum("orders"), spentPaise: sum("spent"), duePaise: sum("due") };
        });
      }
      const totals = await sales.supplierTotals(rows.map((row) => row.id));
      return rows.map((row) => {
        const { purchaseCount = 0, totalPaise = 0, paidPaise = 0 } = totals.find((t) => t.supplierId === row.id) ?? {};
        return { ...row, purchaseCount, totalPaise, paidPaise, duePaise: totalPaise - paidPaise };
      });
    },
    // Customers with bills or history stay, so those records keep their name
    async deleteCustomer(id) {
      await find(s.customers, id, "Customer");
      try {
        await repo.remove(s.customers, id);
      } catch (error) {
        if (!/FOREIGN KEY/i.test(`${error.message} ${error.cause?.message ?? ""}`)) throw error;
        throw new AppError(409, "CUSTOMER_IN_USE", "This customer has bills or history, so it cannot be deleted.");
      }
      return { deleted: true };
    },
    // Suppliers with purchase records stay, so those bills keep their name
    async deleteSupplier(id) {
      await find(s.suppliers, id, "Supplier");
      try {
        await repo.remove(s.suppliers, id);
      } catch (error) {
        if (!/FOREIGN KEY/i.test(`${error.message} ${error.cause?.message ?? ""}`)) throw error;
        throw new AppError(409, "SUPPLIER_IN_USE", "This supplier has purchases, so it cannot be deleted.");
      }
      return { deleted: true };
    },
    async customer(id) {
      const customer = await find(s.customers, id, "Customer");
      return { ...customer, outstandingPaise: await sales.outstanding(id), activities: await sales.activities(id) };
    },
    async saveContact(table, values, id) {
      const row = id ? await repo.update(table, id, values) : await repo.insert(table, values);
      if (!row) throw missing("Record");
      return row;
    },
  };
}