// Products from the backend, shaped like the ones the Products page already uses
import { useCallback, useEffect, useState } from "react";
import { api } from "../api/client";
import { loadBranches } from "./serverBranch";
import { useAuth } from "../context/AuthContext";

const rupees = (paise) => (paise || 0) / 100;
const paise = (value) => Math.round(Number(value || 0) * 100);
const TYPES = { sell: "Sell", rent: "Rent", both: "Both" };

const fromServer = (p, branchId) => {
  const stock = p.stock.find((row) => row.branchId === branchId);
  return {
    id: p.id, name: p.name, code: p.code, category: p.category, type: TYPES[p.type],
    brand: p.extra?.brand ?? "", customFields: p.extra?.customFields ?? [],
    purchasePrice: rupees(p.extra?.purchasePricePaise), sellingPrice: rupees(p.salePricePaise),
    rentalPrice: rupees(p.rentPricePaise), expiryDate: p.expiryDate,
    quantity: stock?.onHand ?? 0, minStock: stock?.minStock ?? 0,
  };
};

// Every change needs the CSRF token and a one-time key
async function send(path, method, body) {
  const { csrfToken } = await api("/auth/me");
  return api(path, { method, body, csrf: csrfToken, key: crypto.randomUUID() });
}

export function useServerProducts(onError) {
  const { user } = useAuth();
  const active = !!user?.server && (user.role === "owner" || user.role === "staff");
  const [products, setProducts] = useState([]);

  const load = useCallback(async () => {
    const { branchId } = await loadBranches();
    const all = [];
    const allowed = user.role !== "staff" || user.permissions?.products?.view;
    for (let offset = 0; allowed; offset += 50) {
      const page = await api(`/products?limit=50&offset=${offset}`);
      all.push(...page);
      if (page.length < 50) break;
    }
    setProducts(all.map((p) => fromServer(p, branchId)));
    return branchId;
  }, [user?.role, user?.permissions?.products?.view]);

  useEffect(() => {
    if (active) load().catch((error) => onError(error.message));
  }, [active, load]);

  async function save(product, editing) {
    const body = {
      code: product.code || product.id, name: product.name, category: product.category,
      type: product.type.toLowerCase(), salePricePaise: paise(product.sellingPrice),
      rentPricePaise: paise(product.rentalPrice), expiryDate: product.expiryDate || "",
      extra: { brand: product.brand, purchasePricePaise: paise(product.purchasePrice), customFields: product.customFields },
    };
    const saved = await send(editing ? `/products/${editing.id}` : "/products", editing ? "PATCH" : "POST", body);
    try {
      const branchId = await load();
      const before = editing?.quantity ?? 0;
      const change = Math.trunc(product.quantity) - before;
      if (change) {
        await send("/inventory/adjust", "POST", { branchId, productId: saved.id, change, reason: "Edited on Products page" });
      }
      if (user.role === "owner" || user.permissions?.products?.edit) {
        await send("/inventory/min-stock", "PUT", { branchId, productId: saved.id, minStock: Math.trunc(product.minStock) });
      }
    } finally {
      await load();
    }
    return saved;
  }

  // Old bills refer to products, so "delete" hides them
  async function remove(product) {
    await send(`/products/${product.id}`, "PATCH", { status: "inactive" });
    await load();
  }

  return { active, products, save, remove, reload: load };
}