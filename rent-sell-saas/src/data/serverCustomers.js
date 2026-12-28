// Customers from the backend, shaped like the Customers pages expect
import { useCallback, useEffect, useState } from "react";
import { api } from "../api/client";
import { fetchAll } from "./serverBranch";
import { useAuth } from "../context/AuthContext";

const digits = (phone) => String(phone ?? "").replace(/\D/g, "").slice(-10);
const clean = (text) => String(text ?? "").trim().toLowerCase();

const fromServer = (c) => ({
  id: `CUS-${c.id.slice(0, 8).toUpperCase()}`, serverId: c.id,
  name: c.name, phone: c.phone, email: c.email, address: c.address,
  totalOrders: c.orderCount, totalSpent: c.spentPaise / 100, outstanding: c.duePaise / 100,
  joined: new Date(c.createdAt).toLocaleDateString("en-CA"),
});

async function send(path, method, body) {
  const { csrfToken } = await api("/auth/me");
  return api(path, { method, body, csrf: csrfToken, key: crypto.randomUUID() });
}

function toBody(form) {
  const phone = digits(form.phone);
  if (!/^[6-9]\d{9}$/.test(phone)) throw new Error("Enter a 10-digit Indian mobile number.");
  return { name: form.name.trim(), phone, email: String(form.email ?? "").trim(), address: String(form.address ?? "").trim() };
}

export function useServerCustomers(onError) {
  const { user } = useAuth();
  const active = !!user?.server && (user.role === "owner" || user.role === "staff");
  const [customers, setCustomers] = useState([]);
  const [loaded, setLoaded] = useState(false);

  const load = useCallback(async () => {
    setCustomers((await fetchAll("/customers")).map(fromServer));
    setLoaded(true);
  }, []);

  useEffect(() => {
    if (active) load().catch((error) => onError(error.message));
  }, [active, load]);

  // Matched by phone, or by name when there is no phone
  const has = (old) => customers.some((c) => (digits(old.phone) ? c.phone === digits(old.phone) : clean(c.name) === clean(old.name)));

  async function save(form, editing) {
    await send(editing ? `/customers/${editing.serverId}` : "/customers", editing ? "PATCH" : "POST", toBody(form));
    await load();
  }

  async function copy(list) {
    const result = { added: 0, failed: [] };
    for (const old of list) {
      try {
        await send("/customers", "POST", toBody(old));
        result.added++;
      } catch (error) {
        result.failed.push(`${old.name}: ${error.message}`);
      }
    }
    await load();
    return result;
  }

  async function remove(customer) {
    await send(`/customers/${customer.serverId}`, "DELETE");
    await load();
  }

  return { active, loaded, customers, has, save, copy, remove };
}