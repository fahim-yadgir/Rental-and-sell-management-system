// Expenses from the backend, shaped like the Expenses page expects
import { useCallback, useEffect, useRef, useState } from "react";
import { api } from "../api/client";
import { loadBranches, fetchAll } from "./serverBranch";
import { useAuth } from "../context/AuthContext";

// Built-in methods are stored as short codes; any other name is stored as typed
const METHODS = { Cash: "cash", Online: "online", UPI: "upi", Card: "card", "Bank Transfer": "bank" };
const LABELS = Object.fromEntries(Object.entries(METHODS).map(([label, value]) => [value, label]));

async function send(path, method, body, key = crypto.randomUUID()) {
  const { csrfToken } = await api("/auth/me");
  return api(path, { method, body, csrf: csrfToken, key });
}

const fromServer = (e) => ({
  id: `EXP-${e.id.slice(0, 8).toUpperCase()}`, serverId: e.id,
  title: e.title || e.category, reference: e.reference, notes: e.notes,
  category: e.category, amount: e.amountPaise / 100, date: e.date,
  method: LABELS[e.method] ?? e.method ?? "Other", productId: e.productId ?? "",
});

const toBody = (data) => ({
  title: data.title, reference: data.reference, notes: data.notes, productId: data.productId || null,
  category: data.category, amountPaise: Math.round(data.amount * 100), date: data.date,
  method: METHODS[data.method] ?? data.method,
});

// The same old record always gives the same key, so importing a file twice adds nothing
async function importKey(row) {
  const text = JSON.stringify([row.oldId, row.title, row.amount, row.date]);
  const hash = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text));
  return `import-${[...new Uint8Array(hash)].map((b) => b.toString(16).padStart(2, "0")).join("")}`;
}

export const PAGE_SIZE = 25;

// Pass `view` to load one page with totals. Without it, every expense is loaded (Reports).
export function useServerExpenses(onError, view) {
  const filters = !view ? "" : new URLSearchParams({
    search: view.search.trim(),
    ...(view.category !== "all" && { category: view.category }),
    ...(view.method !== "all" && { method: METHODS[view.method] ?? view.method }),
    ...(view.from && { from: view.from }), ...(view.to && { to: view.to }),
  }).toString();
  const latest = useRef(0);
  const [summary, setSummary] = useState(null);
  const { user } = useAuth();
  const active = !!user?.server && user.role === "owner";
  const [expenses, setExpenses] = useState([]);

  const load = useCallback(async () => {
    const request = ++latest.current;
    if (!view) return setExpenses((await fetchAll("/expenses")).map(fromServer));
    const [rows, totals] = await Promise.all([
      api(`/expenses?${filters}&limit=${PAGE_SIZE}&offset=${view.page * PAGE_SIZE}`),
      api(`/expenses/summary?${filters}`),
    ]);
    // A slower, older search must not replace a newer one
    if (request !== latest.current) return;
    setExpenses(rows.map(fromServer));
    setSummary(totals);
  }, [filters, view?.page]);

  useEffect(() => {
    if (active) load().catch((error) => onError(error.message));
  }, [active, load]);

  // Every expense matching the filters, for CSV export
  const allMatching = async () => (await fetchAll(`/expenses?${filters}`)).map(fromServer);

  async function save(data, editing) {
    if (editing) await send(`/expenses/${editing.serverId}`, "PATCH", toBody(data));
    else await send("/expenses", "POST", { ...toBody(data), branchId: (await loadBranches()).branchId });
    await load();
  }

  async function importRows(rows) {
    const { branchId } = await loadBranches();
    const result = { added: 0, skipped: 0, failed: [] };
    try {
      for (const row of rows) {
        try {
          await send("/expenses", "POST", { ...toBody(row), branchId }, await importKey(row));
          result.added++;
        } catch (error) {
          if (/already processed/i.test(error.message)) result.skipped++;
          else result.failed.push(`${row.title}: ${error.message}`);
        }
      }
    } finally {
      await load();
    }
    return result;
  }

  async function remove(expense) {
    await send(`/expenses/${expense.serverId}`, "DELETE");
    await load();
  }

  return { active, summary, allMatching, expenses, save, remove, importRows };
}