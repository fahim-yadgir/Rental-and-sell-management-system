// Rentals from the backend, shaped like the Rentals page expects
import { useCallback, useEffect, useRef, useState } from "react";
import { api } from "../api/client";
import { loadBranches, fetchAll } from "./serverBranch";
import { useServerProducts } from "./serverProducts";
import { useAuth } from "../context/AuthContext";

const rupees = (paise) => paise / 100;
const paise = (value) => Math.round(Number(value || 0) * 100);
const METHODS = { Cash: "cash", Online: "online", UPI: "upi", Card: "card", "Bank Transfer": "bank" };
const LABELS = Object.fromEntries(Object.entries(METHODS).map(([label, value]) => [value, label]));
const day = (time) => new Date(time).toLocaleDateString("en-CA");

async function send(path, method, body) {
  const { csrfToken } = await api("/auth/me");
  return api(path, { method, body, csrf: csrfToken, key: crypto.randomUUID() });
}

// The website's total and paid include the deposit; the server keeps them apart
function shape(rental, customer, nameOf) {
  const active = rental.status === "active";
  const depositIn = rental.payments.filter((p) => p.kind === "deposit").reduce((sum, p) => sum + p.amountPaise, 0);
  const due = rental.totalPaise - rental.paidPaise + (active ? rental.depositPaise - depositIn : 0);
  const total = rental.totalPaise + rental.depositPaise;
  return {
    id: rental.number, serverId: rental.id, branchId: rental.branchId, customerId: rental.customerId,
    depositHeld: rupees(rental.depositHeldPaise), billDue: rupees(rental.totalPaise - rental.paidPaise), customer: customer?.name ?? "Customer", phone: customer?.phone ?? "",
    date: day(rental.createdAt), startDate: rental.startDate, returnDate: rental.dueDate,
    subtotal: rupees(rental.subtotalPaise), discount: rupees(rental.discountPaise), tax: rupees(rental.taxPaise),
    taxIncluded: rental.taxPaise > 0 && rental.totalPaise - rental.lateFeePaise === rental.subtotalPaise - rental.discountPaise,
    deposit: rupees(rental.depositPaise), total: rupees(total), paid: rupees(total - due), lateFee: rupees(rental.lateFeePaise),
    returned: !active, cancelled: rental.status === "cancelled", returnedOn: active ? undefined : day(rental.updatedAt),
    depositRefunded: rental.payments.some((p) => p.kind === "deposit_refund"),
    items: rental.items.map((item) => ({
      productId: item.productId, name: item.productName ?? nameOf(item.productId), quantity: item.quantity,
      returnedQty: item.returnedQty, rate: rupees(item.pricePaise),
    })),
  };
}

export const PAGE_SIZE = 25;

// Pass `view` to load one page with totals. `all` loads every booking (Reports).
export function useServerRentals(onError, { all = false, view } = {}) {
  const filters = !view ? "" : new URLSearchParams({
    search: view.search.trim(), booking: view.booking, payment: view.payment, today: new Date().toLocaleDateString("en-CA"),
    ...(view.dueBy && { dueBy: view.dueBy }), ...(view.from && { from: view.from }), ...(view.to && { to: view.to }),
  }).toString();
  const latest = useRef(0);
  const toRentalRef = useRef(null);
  const { active, products, reload } = useServerProducts(onError);
  const { user } = useAuth();
  const isStaff = user?.role === "staff";
  // Staff may lack access to these records or to products; skip what the server would refuse
  const mayView = !isStaff || !!user?.permissions?.rentals?.view;
  const mayViewProducts = !isStaff || !!user?.permissions?.products?.view;
  const [tax, setTax] = useState(null);
  useEffect(() => {
    if (active && (!isStaff || user?.permissions?.sales?.view)) api("/sales/tax-settings").then(setTax).catch(() => {});
  }, [active]);
  const [data, setData] = useState({ rentals: [], payments: [], customers: [], branchId: "", hasMore: false });
  const [pages, setPages] = useState(all ? Infinity : 1);

  const load = useCallback(async () => {
    const request = ++latest.current;
    const [customers, current, removed, { branchId }] = await Promise.all([
      fetchAll("/customers").catch(() => []), mayViewProducts ? fetchAll("/products") : [], mayViewProducts ? fetchAll("/products?status=inactive") : [], loadBranches(),
    ]);
    const list = [];
    let hasMore = mayView && !view;
    for (let page = 0; page < pages && hasMore; page++) {
      const rows = await api(`/rentals?include=details&limit=50&offset=${page * 50}`);
      list.push(...rows);
      hasMore = rows.length === 50;
    }
    // One page, the totals, and every open booking (needed to know which units are free)
    const [pageRows, summary, openRows] = view && mayView ? await Promise.all([
      api(`/rentals?include=details&${filters}&limit=${PAGE_SIZE}&offset=${view.page * PAGE_SIZE}`),
      api(`/rentals/summary?${filters}`),
      fetchAll("/rentals?include=details&booking=open"),
    ]) : [[], null, []];
    list.push(...pageRows);
    const nameOf = (id) => [...current, ...removed].find((p) => p.id === id)?.name ?? "Product";
    const toRental = (r) => shape(r, customers.find((c) => c.id === r.customerId), nameOf);
    const rentals = list.map(toRental);
    const payments = list.flatMap((rental) => rental.payments
      .filter((p) => p.method !== "deposit") // moves no money
      .map((p) => ({
        id: p.id, reference: rental.number, amount: rupees(p.amountPaise), method: LABELS[p.method] ?? p.method,
        date: day(p.createdAt), type: p.direction === "out" ? "Refund" : "Customer Payment",
        transactionType: "Rental", status: "Completed",
      })));
    // A slower, older search must not replace a newer one
    if (request !== latest.current) return;
    toRentalRef.current = toRental;
    setData({ rentals, payments, customers, branchId, hasMore, summary, open: openRows.map(toRental) });
  }, [pages, mayView, mayViewProducts, filters, view?.page]);

  useEffect(() => {
    if (active) load().catch((error) => onError(error.message));
  }, [active, load]);
  // Every booking matching the filters, for CSV export
  const allMatching = async () => (await fetchAll(`/rentals?include=details&${filters}`)).map(toRentalRef.current);
  const loadMore = () => setPages((n) => n + 1);

  async function run(action) {
    try {
      return await action();
    } finally {
      await Promise.all([load(), reload()]);
    }
  }

  // Money goes to the rent first, then to the deposit
  async function collect(id, amountPaise, method) {
    const rental = await api(`/rentals/${id}`);
    const toRent = Math.min(amountPaise, rental.totalPaise - rental.paidPaise);
    const post = (amount, kind) => send(`/rentals/${id}/payments`, "POST", { amountPaise: amount, method: METHODS[method] ?? "cash", kind });
    if (toRent > 0) await post(toRent, "rent");
    if (amountPaise - toRent > 0) await post(amountPaise - toRent, "deposit");
  }

  // Tax setting, customer and lines shared by create and edit
  async function prepare(form) {
    const digits = form.phone.replace(/\D/g, "").slice(-10);
    const found = (await api(`/customers?limit=50&search=${digits}`)).find((c) => c.phone === digits);
    const customerId = (found ?? (await send("/customers", "POST", { name: form.customer, phone: digits }))).id;
    const lines = {};
    for (const item of form.items) {
      const line = (lines[item.productId] ??= { productId: item.productId, quantity: 0, pricePaise: paise(item.rate) });
      line.quantity += Number(item.quantity);
    }
    // Tax applies to this bill only; the server ignores it from staff
    const tax = { enabled: Number(form.taxRate) > 0, rateBp: Math.round(Number(form.taxRate || 0) * 100), included: !!form.taxIncluded };
    return { customerId, items: Object.values(lines), ...(!isStaff && { tax }) };
  }

  const update = (rental, form) => run(async () => {
    const { customerId, items, tax } = await prepare(form);
    await send(`/rentals/${rental.serverId}`, "PUT", {
      customerId, items, tax, startDate: form.startDate, dueDate: form.returnDate,
      discountPaise: paise(form.discount), depositPaise: paise(form.deposit),
    });
  });
  const remove = (rental) => run(() => send(`/rentals/${rental.serverId}`, "DELETE"));
  const extend = (rental, dueDate) => run(() => send(`/rentals/${rental.serverId}/extend`, "POST", { dueDate }));

  const create = (form) => run(async () => {
    const { customerId, items, tax } = await prepare(form);
    const { branchId } = await loadBranches();

    const rental = await send("/rentals", "POST", {
      branchId, customerId, items, tax, startDate: form.startDate, dueDate: form.returnDate,
      discountPaise: paise(form.discount), depositPaise: paise(form.deposit),
    });
    if (form.method === "Cash + Online") {
      await collect(rental.id, paise(form.cashPart), "Cash");
      await collect(rental.id, paise(form.paid) - paise(form.cashPart), "Online");
    } else if (form.paid > 0) {
      await collect(rental.id, paise(form.paid), form.method);
    }
    return rental.number;
  });

  const pay = (rental, amount, method) => run(() => collect(rental.serverId, paise(amount), method));

  const giveBack = (rental, items, extra) => run(() => send(`/rentals/${rental.serverId}/returns`, "POST", { items, ...extra }));
  const returnAll = (rental, { lateFee, gracePeriod, lateFeeRate, keep }) => run(async () => {
    if (!isStaff) await send("/rentals/settings", "PUT", { lateFeePaisePerDay: paise(lateFeeRate), graceDays: Math.trunc(Number(gracePeriod) || 0) });
    const items = rental.items.filter((i) => i.quantity > i.returnedQty).map((i) => ({ productId: i.productId, quantity: i.quantity - i.returnedQty }));
    await send(`/rentals/${rental.serverId}/returns`, "POST", { items, lateFeePaise: paise(lateFee), keepDepositPaise: paise(keep) });
  });
  // `after` is the item list with the new returned quantities
  const returnSome = (rental, after) => {
    const items = after
      .map((item, i) => ({ productId: item.productId, quantity: item.returnedQty - (rental.items[i].returnedQty || 0) }))
      .filter((item) => item.quantity > 0);
    return items.length ? giveBack(rental, items) : Promise.resolve();
  };
  const cancel = (rental) => run(() => send(`/rentals/${rental.serverId}/cancel`, "POST", {}));

  return { allMatching,  active, products, mayViewProducts, ...data, tax, loadMore, update, remove, extend, create, pay, returnAll, returnSome, cancel };
}