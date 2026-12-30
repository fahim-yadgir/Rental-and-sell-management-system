// Customers from the backend, shaped like the Customers pages expect
import { useCallback, useEffect, useRef, useState } from "react";
import { api } from "../api/client";
import { fetchAll } from "./serverBranch";
import { useAuth } from "../context/AuthContext";

const digits = (phone) => String(phone ?? "").replace(/\D/g, "").slice(-10);
const clean = (text) => String(text ?? "").trim().toLowerCase();

const fromServer = (c) => ({
  id: `CUS-${c.id.slice(0, 8).toUpperCase()}`, serverId: c.id,
  name: c.name, phone: c.phone, email: c.email, address: c.address,
  totalOrders: c.orderCount, totalSpent: c.spentPaise / 100, outstanding: c.duePaise / 100,
  consent: !!c.whatsappConsent,
  joined: new Date(c.createdAt).toLocaleDateString("en-CA"),
});

async function send(path, method, body) {
  const { csrfToken } = await api("/auth/me");
  return api(path, { method, body, csrf: csrfToken, key: crypto.randomUUID() });
}

function toBody(form) {
  const phone = digits(form.phone);
  if (!/^[6-9]\d{9}$/.test(phone)) throw new Error("Enter a 10-digit Indian mobile number.");
  return { name: form.name.trim(), phone, email: String(form.email ?? "").trim(), address: String(form.address ?? "").trim(), whatsappConsent: form.consent ? 1 : 0 };
}

export const PAGE_SIZE = 25;

// Pass `view` to load one page with totals. Without it, every customer is loaded.
export function useServerCustomers(onError, view) {
  const filters = !view ? "" : new URLSearchParams({
    search: view.search.trim(), balance: view.balance,
    ...(view.from && { from: view.from }), ...(view.to && { to: view.to }),
  }).toString();
  const latest = useRef(0);
  const [page, setPageData] = useState({ rows: [], summary: null });
  const { user } = useAuth();
  const active = !!user?.server && (user.role === "owner" || user.role === "staff");
  const [customers, setCustomers] = useState([]);
  const [loaded, setLoaded] = useState(false);

  const load = useCallback(async () => {
    const request = ++latest.current;
    // Every customer is needed only to find ones saved in this browser but not yet copied
    const every = !view || view.hasSaved ? await fetchAll("/customers") : [];
    const [rows, summary] = view ? await Promise.all([
      api(`/customers?${filters}&limit=${PAGE_SIZE}&offset=${view.page * PAGE_SIZE}`),
      api(`/customers/summary?${filters}`),
    ]) : [every, null];
    // A slower, older search must not replace a newer one
    if (request !== latest.current) return;
    setCustomers(every.map(fromServer));
    setPageData({ rows: rows.map(fromServer), summary });
    setLoaded(true);
  }, [filters, view?.page, view?.hasSaved]);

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

  // Every customer matching the filters, for CSV export
  const allMatching = async () => (await fetchAll(`/customers?${filters}`)).map(fromServer);

  return { active, loaded, customers: view ? page.rows : customers, summary: page.summary, allMatching, has, save, copy, remove };
}