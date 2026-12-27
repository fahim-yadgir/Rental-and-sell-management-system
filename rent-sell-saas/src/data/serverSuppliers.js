// Suppliers from the backend, shaped like the Suppliers page expects
import { useCallback, useEffect, useState } from "react";
import { api } from "../api/client";
import { fetchAll } from "./serverBranch";
import { useAuth } from "../context/AuthContext";

const rupees = (paise) => (paise || 0) / 100;
const digits = (phone) => String(phone ?? "").replace(/\D/g, "").slice(-10);
const clean = (text) => String(text ?? "").trim().toLowerCase();

const fromServer = (s) => ({
  id: `SUP-${s.id.slice(0, 8).toUpperCase()}`, serverId: s.id,
  name: s.name, contactPerson: s.contactPerson, phone: s.phone, email: s.email, address: s.address,
  totalPurchases: s.purchaseCount, totalAmount: rupees(s.totalPaise),
  paidAmount: rupees(s.paidPaise), outstanding: rupees(s.duePaise),
  joined: new Date(s.createdAt).toLocaleDateString("en-CA"),
});

async function send(path, method, body) {
  const { csrfToken } = await api("/auth/me");
  return api(path, { method, body, csrf: csrfToken, key: crypto.randomUUID() });
}

function toBody(form) {
  const phone = digits(form.phone);
  if (!/^[6-9]\d{9}$/.test(phone)) throw new Error("Enter a 10-digit Indian mobile number.");
  return {
    name: form.name.trim(), contactPerson: String(form.contactPerson ?? "").trim(), phone,
    email: String(form.email ?? "").trim(), address: String(form.address ?? "").trim(),
  };
}

export function useServerSuppliers(onError) {
  const { user } = useAuth();
  const active = !!user?.server && user.role === "owner";
  const [suppliers, setSuppliers] = useState([]);
  const [loaded, setLoaded] = useState(false);

  const load = useCallback(async () => {
    setSuppliers((await fetchAll("/suppliers")).map(fromServer));
    setLoaded(true);
  }, []);

  useEffect(() => {
    if (active) load().catch((error) => onError(error.message));
  }, [active, load]);

  // Matched by name or phone, so copying again adds no duplicates
  const has = (old) => suppliers.some((s) => clean(s.name) === clean(old.name) || (digits(old.phone) && s.phone === digits(old.phone)));

  async function save(form, editing) {
    await send(editing ? `/suppliers/${editing.serverId}` : "/suppliers", editing ? "PATCH" : "POST", toBody(form));
    await load();
  }

  async function copy(list) {
    const result = { added: 0, failed: [] };
    for (const old of list) {
      try {
        await send("/suppliers", "POST", toBody(old));
        result.added++;
      } catch (error) {
        result.failed.push(`${old.name}: ${error.message}`);
      }
    }
    await load();
    return result;
  }

  async function remove(supplier) {
    await send(`/suppliers/${supplier.serverId}`, "DELETE");
    await load();
  }

  async function pay(supplier, amount, method) {
    try {
      await send(`/purchases/suppliers/${supplier.serverId}/payments`, "POST", {
        amountPaise: Math.round(amount * 100), method: method.toLowerCase(),
      });
    } finally {
      await load();
    }
  }

  return { active, loaded, suppliers, has, save, copy, remove, pay };
}