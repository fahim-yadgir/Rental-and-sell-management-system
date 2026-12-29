import * as s from "../db/schema/index.js";
import { AppError } from "../utils/http.js";

const bad = (code, message) => new AppError(409, code, message);
const missing = (what) => new AppError(404, "NOT_FOUND", `${what} not found.`);
const KNOWN = [
  [/idempotency_keys/i, "ALREADY_DONE", "This request was already processed."],
  [/NOT_AVAILABLE/, "NOT_AVAILABLE", "Not enough units are free on those dates."],
  [/DEPOSIT_TOO_HIGH/, "DEPOSIT_TOO_HIGH", "That is more than the deposit required."],
  [/OVERPAID/, "OVERPAID", "The payment is more than the amount due."],
  [/OVER_RETURN/, "OVER_RETURN", "You cannot return more than is out."],
  [/RENTAL_CLOSED/, "RENTAL_CLOSED", "This rental is already closed."],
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

export const today = () => new Date(Date.now() + 330 * 60_000).toISOString().slice(0, 10); // India time
const daysBetween = (from, to) => Math.round((Date.parse(to) - Date.parse(from)) / 86_400_000);

export function rentalService({ rentals, repo, shops, user, tenant }) {
  const log = (action, meta) => repo.insert(s.activityLogs, { userId: user.id, action, meta });
  const find = async (table, id, what) => {
    const row = await repo.get(table, id);
    if (!row) throw missing(what);
    return row;
  };
  const allowed = (action) => user.role === "owner" || tenant.permissions?.rentals?.[action] === true;
  const settings = async () => (await shops.byId(tenant.shopId)).settings ?? {};
  const money = (amountPaise, method, kind = "payment", direction = "in") => ({
    amountPaise, method, kind, direction, collectedBy: user.id,
    verifiedAt: user.role === "staff" && method === "cash" && direction === "in" ? null : Date.now(),
  });
  const taxFor = (net, tax) => {
    const rate = tax?.enabled ? tax.rateBp : 0;
    const taxPaise = Math.round((net * rate) / (tax?.included ? 10_000 + rate : 10_000));
    return { taxPaise, totalPaise: tax?.included ? net : net + taxPaise };
  };
  const held = (payments) => payments.filter((p) => p.refType === "rental").reduce((sum, p) =>
    p.kind === "deposit" ? sum + p.amountPaise : ["deposit_refund", "deposit_applied"].includes(p.kind) ? sum - p.amountPaise : sum, 0);

  const get = async (id) => {
    const rental = await find(s.rentals, id, "Rental");
    const payments = await rentals.payments(id);
    return {
      ...rental, overdue: rental.status === "active" && rental.dueDate < today(),
      depositHeldPaise: held(payments), items: await rentals.items(id), payments, events: await rentals.events(id),
    };
  };
  const active = async (id) => {
    const rental = await get(id);
    if (rental.status !== "active") throw bad("RENTAL_CLOSED", "This rental is already closed.");
    return rental;
  };

  return {
    get,
    summary: (query) => rentals.summary(query),
    async list({ include, ...query }) {
      const rows = await rentals.list(query);
      if (include !== "details" || !rows.length) return rows;
      const ids = rows.map((row) => row.id);
      const [items, paid] = await Promise.all([rentals.itemsFor(ids), rentals.paymentsFor(ids)]);
      return rows.map((row) => {
        const payments = paid.filter((payment) => payment.refId === row.id);
        return {
          ...row, overdue: row.status === "active" && row.dueDate < today(),
          depositHeldPaise: held(payments), items: items.filter((item) => item.rentalId === row.id), payments,
        };
      });
    },
    rentalSettings: async () => (await settings()).rental ?? { lateFeePaisePerDay: 0, graceDays: 0 },
    async saveSettings(rental) {
      await shops.update(tenant.shopId, { settings: { ...(await settings()), rental } });
      await log("rental.settings", rental);
      return rental;
    },

    // Rent = daily price x quantity x days. Prices and deposit come from the database.
    async create(key, input) {
      const { branchId, customerId, startDate, dueDate, items, discountPaise, paidPaise, depositPaidPaise, method } = input;
      await find(s.branches, branchId, "Branch");
      await find(s.customers, customerId, "Customer");
      if (startDate < today() || dueDate < startDate) throw bad("BAD_DATES", "Check the start and return dates.");
      const days = Math.max(1, daysBetween(startDate, dueDate));

      const found = await rentals.productsByIds(items.map((i) => i.productId));
      let depositPaise = 0;
      const lines = items.map(({ productId, quantity }) => {
        const product = found.find((p) => p.id === productId);
        if (!product) throw missing("Product");
        if (product.status !== "active" || product.type === "sell") throw bad("NOT_FOR_RENT", `${product.name} is not for rent.`);
        depositPaise += product.depositPaise * quantity;
        const own = items.find((i) => i.productId === productId).pricePaise;
        if (own !== undefined && user.role !== "owner" && own !== product.rentPricePaise) {
          throw new AppError(403, "FORBIDDEN", "Only the owner can change the price.");
        }
        return { productId, quantity, pricePaise: own ?? product.rentPricePaise };
      });
      if (input.depositPaise !== undefined) depositPaise = input.depositPaise; // the deposit agreed on the bill
      const subtotalPaise = lines.reduce((sum, l) => sum + l.quantity * l.pricePaise * days, 0);
      if (discountPaise > subtotalPaise) throw bad("BAD_DISCOUNT", "The discount is more than the bill.");
      const { taxPaise, totalPaise } = taxFor(subtotalPaise - discountPaise, (user.role === "owner" && input.tax) || (await settings()).tax);
      if (paidPaise > totalPaise) throw bad("OVERPAID", "The payment is more than the amount due.");
      if (depositPaidPaise > depositPaise) throw bad("DEPOSIT_TOO_HIGH", "That is more than the deposit required.");
      if ((paidPaise || depositPaidPaise) && !allowed("collectPayment")) throw new AppError(403, "FORBIDDEN", "You cannot collect payments.");

      const id = crypto.randomUUID();
      const payments = [
        ...(paidPaise ? [money(paidPaise, method)] : []),
        ...(depositPaidPaise ? [money(depositPaidPaise, method, "deposit")] : []),
      ];
      for (let attempt = 1; ; attempt++) {
        const rental = {
          id, branchId, customerId, startDate, dueDate, number: await rentals.nextNumber(),
          subtotalPaise, discountPaise, taxPaise, totalPaise, paidPaise, depositPaise, status: "active",
        };
        try {
          await guarded(() => rentals.create({ guard: { userId: user.id, key }, rental, items: lines, payments }));
          break;
        } catch (error) {
          if (!/rentals\.number|UNIQUE constraint failed: rentals/i.test(causeOf(error)) || attempt >= 3) throw error;
        }
      }
      await log("rental.create", { rentalId: id });
      return get(id);
    },

    async pay(key, id, { amountPaise, method, kind }) {
      const rental = await find(s.rentals, id, "Rental");
      if (kind === "deposit" && rental.status !== "active") throw bad("RENTAL_CLOSED", "This rental is already closed.");
      const values = money(amountPaise, method, kind === "deposit" ? "deposit" : "payment");
      await guarded(() => rentals.addPayment({ guard: { userId: user.id, key }, rental, values }));
      await log("rental.payment", { rentalId: id, amountPaise, kind });
      return get(id);
    },

    async extend(key, id, { dueDate }) {
      const rental = await active(id);
      if (dueDate <= rental.dueDate || dueDate < today()) throw bad("BAD_DATES", "Choose a later return date.");
      const added = Math.max(1, daysBetween(rental.startDate, dueDate)) - Math.max(1, daysBetween(rental.startDate, rental.dueDate));
      const extraSubtotal = rental.items.reduce((sum, i) => sum + (i.quantity - i.returnedQty) * i.pricePaise * added, 0);
      const { taxPaise: extraTax, totalPaise: extraTotal } = taxFor(extraSubtotal, (await settings()).tax);
      await guarded(() => rentals.extend({ guard: { userId: user.id, key }, rental, dueDate, extraSubtotal, extraTax, extraTotal }));
      await log("rental.extend", { rentalId: id, dueDate });
      return get(id);
    },

    // The last return adds late fee and damage, then settles the deposit
    async update(key, id, input) {
      const rental = await active(id);
      if (rental.items.some((i) => i.returnedQty)) throw bad("PARTLY_RETURNED", "Items were already returned, so it cannot be edited.");
      const { customerId, startDate, dueDate, items, discountPaise, depositPaise, refundMethod } = input;
      await find(s.customers, customerId, "Customer");
      if (dueDate < startDate || (startDate !== rental.startDate && startDate < today())) throw bad("BAD_DATES", "Check the start and return dates.");

      const found = await rentals.productsByIds(items.map((i) => i.productId));
      const lines = items.map(({ productId, quantity, pricePaise }) => {
        const product = found.find((p) => p.id === productId);
        if (!product) throw missing("Product");
        return { productId, quantity, pricePaise: pricePaise ?? product.rentPricePaise };
      });
      const days = Math.max(1, daysBetween(startDate, dueDate));
      const subtotalPaise = lines.reduce((sum, l) => sum + l.quantity * l.pricePaise * days, 0);
      if (discountPaise > subtotalPaise) throw bad("BAD_DISCOUNT", "The discount is more than the bill.");
      const { taxPaise, totalPaise } = taxFor(subtotalPaise - discountPaise, (user.role === "owner" && input.tax) || (await settings()).tax);

      // Money above the new bill or deposit is recorded as refunded
      const extra = Math.max(0, rental.paidPaise - totalPaise);
      const extraDeposit = Math.max(0, rental.depositHeldPaise - depositPaise);
      const payments = [
        ...(extra ? [money(extra, refundMethod, "refund", "out")] : []),
        ...(extraDeposit ? [money(extraDeposit, refundMethod, "deposit_refund", "out")] : []),
      ];
      const changes = {
        customerId, startDate, dueDate, subtotalPaise, discountPaise, taxPaise, totalPaise, depositPaise,
        paidPaise: rental.paidPaise - extra,
      };
      await guarded(() => rentals.update({ guard: { userId: user.id, key }, rental, changes, items: lines, payments }));
      await log("rental.update", { rentalId: id });
      return get(id);
    },

    async remove(id) {
      const rental = await get(id);
      await rentals.remove(rental);
      await log("rental.delete", { number: rental.number, totalPaise: rental.totalPaise, paidPaise: rental.paidPaise });
      return { deleted: true };
    },

    async returnItems(key, id, { items, damagePaise, refundMethod, lateFeePaise: agreedFee, keepDepositPaise }) {
      if (keepDepositPaise && user.role !== "owner") throw new AppError(403, "FORBIDDEN", "Only the owner can keep a deposit.");
      // Only the owner may change the calculated late fee
      if (agreedFee !== undefined && user.role !== "owner") throw new AppError(403, "FORBIDDEN", "Only the owner can change the late fee.");
      const rental = await active(id);
      const lines = items.map(({ productId, quantity }) => {
        const item = rental.items.find((i) => i.productId === productId);
        if (!item || quantity > item.quantity - item.returnedQty) throw bad("OVER_RETURN", "You cannot return more than is out.");
        return { itemId: item.id, productId, quantity };
      });
      const out = rental.items.reduce((sum, i) => sum + i.quantity - i.returnedQty, 0);
      const final = out === lines.reduce((sum, l) => sum + l.quantity, 0);
      if (!final && (damagePaise || keepDepositPaise)) throw bad("NOT_FINAL", "Enter damage charges with the final return.");

      let changes = { status: "active" };
      const payments = [];
      if (final) {
        const { lateFeePaisePerDay = 0, graceDays = 0 } = (await settings()).rental ?? {};
        const late = Math.max(0, daysBetween(rental.dueDate, today()));
        const lateFeePaise = agreedFee ?? Math.max(0, late - graceDays) * lateFeePaisePerDay;
        let totalPaise = rental.totalPaise + lateFeePaise + damagePaise;
        let applied = Math.min(rental.depositHeldPaise, totalPaise - rental.paidPaise);
        if (keepDepositPaise > rental.depositHeldPaise - applied) throw bad("KEEP_TOO_HIGH", "You cannot keep more than the unused deposit.");
        // A kept amount is charged on the bill and paid from the deposit
        totalPaise += keepDepositPaise;
        applied += keepDepositPaise;
        const refund = rental.depositHeldPaise - applied;
        changes = { status: "returned", lateFeePaise, totalPaise, paidPaise: rental.paidPaise + applied };
        if (applied) payments.push(money(applied, "deposit"), money(applied, "deposit", "deposit_applied", "out"));
        if (refund) payments.push(money(refund, refundMethod, "deposit_refund", "out"));
      }
      await guarded(() => rentals.returnItems({ guard: { userId: user.id, key }, rental, lines, changes, payments, type: final ? "return" : "partial_return" }));
      await log("rental.return", { rentalId: id, final });
      return get(id);
    },

    async cancel(key, id, { refundMethod }) {
      const rental = await active(id);
      if (rental.items.some((i) => i.returnedQty)) throw bad("PARTLY_RETURNED", "Items were already returned, so it cannot be cancelled.");
      const payments = [
        ...(rental.paidPaise ? [money(rental.paidPaise, refundMethod, "refund", "out")] : []),
        ...(rental.depositHeldPaise ? [money(rental.depositHeldPaise, refundMethod, "deposit_refund", "out")] : []),
      ];
      const changes = { status: "cancelled", totalPaise: 0, paidPaise: 0 };
      await guarded(() => rentals.returnItems({ guard: { userId: user.id, key }, rental, lines: [], changes, payments, type: "cancel" }));
      await log("rental.cancel", { rentalId: id });
      return get(id);
    },
  };
}