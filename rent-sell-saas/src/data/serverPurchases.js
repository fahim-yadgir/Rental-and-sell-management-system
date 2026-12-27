// Purchases from the backend, shaped like the Purchases page expects
import { useCallback, useEffect, useState } from "react";
import { api } from "../api/client";
import { loadBranches, fetchAll } from "./serverBranch";
import { useServerProducts } from "./serverProducts";
import { useAuth } from "../context/AuthContext";

const rupees = (paise) => paise / 100;
const paise = (value) => Math.round(Number(value || 0) * 100);
const digits = (phone) => String(phone ?? "").replace(/\D/g, "").slice(-10);
const clean = (text) => String(text ?? "").trim().toLowerCase();
const METHODS = { Cash: "cash", Online: "online", UPI: "upi", Card: "card", "Bank Transfer": "bank" };
const LABELS = Object.fromEntries(Object.entries(METHODS).map(([label, value]) => [value, label]));
const day = (time) => new Date(time).toLocaleDateString("en-CA");

async function send(path, method, body) {
  const { csrfToken } = await api("/auth/me");
  return api(path, { method, body, csrf: csrfToken, key: crypto.randomUUID() });
}

function shape(purchase, supplier) {
  const { totalPaise: total, paidPaise: paid } = purchase;
  return {
    id: purchase.number, serverId: purchase.id,
    supplier: supplier?.name ?? "Supplier", phone: supplier?.phone ?? "",
    date: purchase.date || day(purchase.createdAt),
    items: purchase.items.reduce((sum, i) => sum + i.quantity, 0),
    lines: purchase.items.map((i) => ({ productId: i.productId, name: i.productName ?? "Product", quantity: i.quantity, cost: rupees(i.pricePaise) })),
    subtotal: rupees(purchase.subtotalPaise), tax: rupees(purchase.taxPaise), discount: rupees(purchase.discountPaise),
    total: rupees(total), paid: rupees(paid),
    status: purchase.status === "cancelled" ? "Cancelled" : paid >= total ? "Paid" : paid > 0 ? "Partial" : "Pending",
  };
}

export function useServerPurchases(onError) {
  const { user } = useAuth();
  const active = !!user?.server && user.role === "owner";
  const catalogue = useServerProducts(onError);
  const [data, setData] = useState({ purchases: [], payments: [], suppliers: [] });

  const load = useCallback(async () => {
    const [rows, suppliers] = await Promise.all([fetchAll("/purchases?include=details"), fetchAll("/suppliers")]);
    setData({
      suppliers,
      purchases: rows.map((p) => shape(p, suppliers.find((s) => s.id === p.supplierId))),
      payments: rows.flatMap((purchase) => purchase.payments.map((p) => ({
        id: p.id, reference: purchase.number, amount: rupees(p.amountPaise), method: LABELS[p.method] ?? p.method,
        date: day(p.createdAt), type: p.direction === "in" ? "Refund" : "Supplier Payment", status: "Completed",
      }))),
    });
  }, []);

  useEffect(() => {
    if (active) load().catch((error) => onError(error.message));
  }, [active, load]);

  // Reload afterwards, even on failure, so stock and balances match the database
  async function run(action) {
    try {
      return await action();
    } finally {
      await Promise.all([load(), catalogue.reload()]);
    }
  }

  async function findOrAddSupplier(name, phone) {
    const number = digits(phone);
    const list = await fetchAll("/suppliers");
    const found = list.find((s) => clean(s.name) === clean(name)) ?? list.find((s) => number && s.phone === number);
    if (found) return found.id;
    if (number && !/^[6-9]\d{9}$/.test(number)) throw new Error("Enter a 10-digit Indian mobile number, or leave the phone empty.");
    return (await send("/suppliers", "POST", { name: name.trim(), phone: number })).id;
  }

  const create = (purchase) => run(async () => {
    // The server takes one line per product
    const lines = {};
    for (const line of purchase.lines) {
      const cost = paise(line.cost);
      const seen = lines[line.productId];
      if (seen && seen.costPaise !== cost) throw new Error("The same product has two different costs. Use one line for it.");
      if (seen) seen.quantity += line.quantity;
      else lines[line.productId] = { productId: line.productId, quantity: line.quantity, costPaise: cost };
    }
    const [{ branchId }, supplierId] = await Promise.all([loadBranches(), findOrAddSupplier(purchase.supplier, purchase.phone)]);
    const saved = await send("/purchases", "POST", {
      branchId, supplierId, date: purchase.date, items: Object.values(lines),
      discountPaise: paise(purchase.discount), taxPaise: paise(purchase.tax), paidPaise: paise(purchase.paid),
      method: METHODS[purchase.method] ?? purchase.method,
    });
    return saved.number;
  });

  const pay = (purchase, amount, method) => run(() =>
    send(`/purchases/${purchase.serverId}/payments`, "POST", { amountPaise: paise(amount), method: METHODS[method] ?? method }));

  const cancel = (purchase) => run(() => send(`/purchases/${purchase.serverId}/cancel`, "POST", {}));

  async function addProduct(product) {
    return (await catalogue.save(product)).id;
  }

  return { active, products: catalogue.products, ...data, create, pay, cancel, addProduct };
}