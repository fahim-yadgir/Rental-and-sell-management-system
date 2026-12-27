// Sales and customers from the backend, shaped like the Sales page expects
import { useCallback, useEffect, useState } from "react";
import { api } from "../api/client";
import { loadBranches } from "./serverBranch";
import { useServerProducts } from "./serverProducts";

const rupees = (paise) => paise / 100;
const paise = (value) => Math.round(Number(value || 0) * 100);
const METHODS = { Cash: "cash", Online: "online", UPI: "upi", Card: "card", "Bank Transfer": "bank" };
const LABELS = Object.fromEntries(Object.entries(METHODS).map(([label, value]) => [value, label]));
const day = (time) => new Date(time).toLocaleDateString("en-CA");

async function send(path, method, body) {
  const { csrfToken } = await api("/auth/me");
  return api(path, { method, body, csrf: csrfToken, key: crypto.randomUUID() });
}

export function useServerSales(onError, statusFor) {
  const { active, products, reload } = useServerProducts(onError);
  const [data, setData] = useState({ sales: [], payments: [], customers: [] });

  const load = useCallback(async () => {
    const [list, customers, removed] = await Promise.all([
      api("/sales?limit=50"), // the newest 50 bills
      api("/customers?limit=50"),
      api("/products?status=inactive&limit=50"),
      ]);
    const [details, current] = await Promise.all([
      Promise.all(list.map((sale) => api(`/sales/${sale.id}`))),
      api("/products?limit=50"),
    ]);
    const nameOf = (id) => [...current, ...removed].find((p) => p.id === id)?.name ?? "Product";

    const sales = details.map((sale) => {
      const customer = customers.find((c) => c.id === sale.customerId);
      const subtotal = rupees(sale.subtotalPaise);
      const discount = rupees(sale.discountPaise);
      const total = rupees(sale.totalPaise);
      const paid = rupees(sale.paidPaise);
      return {
        id: sale.number, serverId: sale.id, customer: customer?.name ?? "Walk-in", phone: customer?.phone ?? "",
        date: day(sale.createdAt), subtotal, discount, total, paid, tax: rupees(sale.taxPaise),
        taxIncluded: sale.taxPaise > 0 && sale.totalPaise === sale.subtotalPaise - sale.discountPaise,
        status: sale.status === "returned" ? "cancelled" : statusFor(total, paid),
        items: sale.items.map((item) => ({
          productId: item.productId, name: nameOf(item.productId), quantity: item.quantity,
          returnedQty: item.returnedQty, price: rupees(item.pricePaise),
        })),
      };
    });
    const payments = details.flatMap((sale) => sale.payments.map((p) => ({
      id: p.id, reference: sale.number, amount: rupees(p.amountPaise), method: LABELS[p.method] ?? p.method,
      date: day(p.createdAt), type: p.kind === "refund" ? "Refund" : "Customer Payment",
      transactionType: "Sales", status: "Completed",
    })));
    setData({ sales, payments, customers });
  }, [statusFor]);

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
    // The server works out the tax, so give it the website's current setting
    await send("/sales/tax-settings", "PUT", { enabled: Number(taxRate) > 0, rateBp: Math.round(Number(taxRate) * 100), included: !!taxIncluded });
    const quantities = {};
    for (const item of items) quantities[item.productId] = (quantities[item.productId] || 0) + Number(item.quantity);
    const [{ branchId }, customerId] = await Promise.all([loadBranches(), findOrAddCustomer(customer, digits)]);

    const split = method === "Cash + Online";
    const sale = await send("/sales", "POST", {
      branchId, customerId,
      items: Object.entries(quantities).map(([productId, quantity]) => ({ productId, quantity })),
      discountPaise: paise(discount),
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

  return { active, products, ...data, create, pay, cancel };
}
