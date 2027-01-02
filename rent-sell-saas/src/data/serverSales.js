// Sales and customers from the backend, shaped like the Sales page expects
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

const defaultStatus = (total, paid) => (paid >= total ? "paid" : paid > 0 ? "partial" : "pending");

export const PAGE_SIZE = 25;

// Pass `view` to load one page of bills with totals. Without it, every bill is loaded.
export function useServerSales(onError, statusFor = defaultStatus, view) {
  const filters = view ? new URLSearchParams({
    search: view.search.trim(), status: view.status,
    ...(view.from && { from: view.from }), ...(view.to && { to: view.to }),
  }).toString() : null;
  const [summary, setSummary] = useState(null);
  const latest = useRef(0);
  const toSaleRef = useRef(null);
  const { active, products, reload } = useServerProducts(onError);
  const { user } = useAuth();
  const isStaff = user?.role === "staff";
  // Staff may lack access to these records or to products; skip what the server would refuse
  const mayView = !isStaff || !!user?.permissions?.sales?.view;
  const mayViewProducts = !isStaff || !!user?.permissions?.products?.view;
  const [tax, setTax] = useState(null);
  useEffect(() => {
    if (active && (!isStaff || user?.permissions?.sales?.view)) api("/sales/tax-settings").then(setTax).catch(() => {});
  }, [active]);
  const [data, setData] = useState({ sales: [], payments: [], customers: [] });

  const load = useCallback(async () => {
    const request = ++latest.current;
    const bills = !mayView ? [] : !view ? fetchAll("/sales?include=details")
      : api(`/sales?include=details&${filters}&limit=${PAGE_SIZE}&offset=${view.page * PAGE_SIZE}`);
    const totals = view && mayView ? api(`/sales/summary?${filters}`) : null;
    const [details, customers, current, removed] = await Promise.all([
      mayView ? bills : [], fetchAll("/customers").catch(() => []),
      mayViewProducts ? fetchAll("/products") : [], mayViewProducts ? fetchAll("/products?status=inactive") : [],
    ]);
    const nameOf = (id) => [...current, ...removed].find((p) => p.id === id)?.name ?? "Product";

    const toSale = (sale) => {
      const customer = customers.find((c) => c.id === sale.customerId);
      const subtotal = rupees(sale.subtotalPaise);
      const discount = rupees(sale.discountPaise);
      const total = rupees(sale.totalPaise);
      const paid = rupees(sale.paidPaise);
      return {
        id: sale.number, serverId: sale.id, branchId: sale.branchId, customer: customer?.name ?? "Walk-in", phone: customer?.phone ?? "",
        date: day(sale.createdAt), subtotal, discount, total, paid, tax: rupees(sale.taxPaise),
        taxIncluded: sale.taxPaise > 0 && sale.totalPaise === sale.subtotalPaise - sale.discountPaise,
        status: sale.status === "returned" ? "cancelled" : statusFor(total, paid),
        items: sale.items.map((item) => ({
          productId: item.productId, name: item.productName ?? nameOf(item.productId), quantity: item.quantity,
          returnedQty: item.returnedQty, price: rupees(item.pricePaise),
        })),
      };
    };
    const sales = details.map(toSale);
    const newSummary = await totals;
    // A slower, older search must not replace a newer one
    if (request !== latest.current) return;
    toSaleRef.current = toSale;
    setSummary(newSummary);
    const payments = details.flatMap((sale) => sale.payments.map((p) => ({
      id: p.id, reference: sale.number, amount: rupees(p.amountPaise), method: LABELS[p.method] ?? p.method,
      date: day(p.createdAt), type: p.kind === "refund" ? "Refund" : "Customer Payment",
      transactionType: "Sales", status: "Completed",
    })));
    setData({ sales, payments, customers });
  }, [statusFor, mayView, mayViewProducts, filters, view?.page]);

  useEffect(() => {
    if (active) load().catch((error) => onError(error.message));
  }, [active, load]);

  // Reload afterwards, even on failure, so the screen matches the database
  async function run(action) {
    try {
      return await action();
    } finally {
      await Promise.all([load(), reload()]);
    }
  }

  async function findOrAddCustomer(name, phone) {
    const found = (await api(`/customers?limit=50&search=${phone}`)).find((c) => c.phone === phone);
    return (found ?? (await send("/customers", "POST", { name, phone }))).id;
  }

  const create = ({ customer, phone, items, discount, taxRate, taxIncluded, paid, method, cashPart }) => run(async () => {
    const digits = phone.replace(/\D/g, "").slice(-10);
    const quantities = {};
    for (const item of items) quantities[item.productId] = (quantities[item.productId] || 0) + Number(item.quantity);
    const [{ branchId }, customerId] = await Promise.all([loadBranches(), findOrAddCustomer(customer, digits)]);

    const split = method === "Cash + Online";
    const sale = await send("/sales", "POST", {
      branchId, customerId,
      items: Object.entries(quantities).map(([productId, quantity]) => ({ productId, quantity })),
      discountPaise: paise(discount),
      // Applies to this bill only; the server ignores it from staff
      ...(!isStaff && { tax: { enabled: Number(taxRate) > 0, rateBp: Math.round(Number(taxRate || 0) * 100), included: !!taxIncluded } }),
      paidPaise: paise(split ? cashPart : paid),
      method: split ? "cash" : METHODS[method] ?? "cash",
    });
    if (split) await send(`/sales/${sale.id}/payments`, "POST", { amountPaise: paise(paid) - paise(cashPart), method: "online" });
    return sale.number;
  });

  const pay = (sale, amount, method) => run(() =>
    send(`/sales/${sale.serverId}/payments`, "POST", { amountPaise: paise(amount), method: METHODS[method] ?? "cash" }));

  // Cancelling returns everything still out and records the refund
  const cancel = (sale) => run(() => send(`/sales/${sale.serverId}/returns`, "POST", {
    reason: "Sale cancelled",
    items: sale.items.filter((i) => i.quantity > i.returnedQty).map((i) => ({ productId: i.productId, quantity: i.quantity - i.returnedQty })),
  }));

  // Some items came back. `after` is the item list with the new returned quantities
  const returnSome = (sale, after) => {
    const items = after
      .map((item, i) => ({ productId: item.productId, quantity: item.returnedQty - (sale.items[i].returnedQty || 0) }))
      .filter((item) => item.quantity > 0);
    return items.length
      ? run(() => send(`/sales/${sale.serverId}/returns`, "POST", { reason: "Returned by customer", items }))
      : Promise.resolve();
  };

  // Every bill matching the filters, for CSV export
  const allMatching = async () => (await fetchAll(`/sales?include=details&${filters}`)).map(toSaleRef.current);

  return { allMatching, active, products, mayViewProducts, ...data, summary, tax, create, pay, cancel, returnSome };
}