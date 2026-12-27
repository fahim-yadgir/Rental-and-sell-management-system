// Expenses from the backend, shaped like the Expenses page expects
import { useCallback, useEffect, useState } from "react";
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

const fromServer = (e, payment) => ({
  id: `EXP-${e.id.slice(0, 8).toUpperCase()}`, serverId: e.id,
  title: e.title || e.category, reference: e.reference, notes: e.notes,
  category: e.category, amount: e.amountPaise / 100, date: e.date,
  method: LABELS[payment?.method] ?? payment?.method ?? "Other", productId: e.productId ?? "",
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

export function useServerExpenses(onError) {
  const { user } = useAuth();
  const active = !!user?.server && user.role === "owner";
  const [expenses, setExpenses] = useState([]);

  const load = useCallback(async () => {
    const [rows, payments] = await Promise.all([fetchAll("/expenses"), fetchAll("/payments?refType=expense")]);
    setExpenses(rows.map((e) => fromServer(e, payments.find((p) => p.refId === e.id))));
  }, []);

  useEffect(() => {
    if (active) load().catch((error) => onError(error.message));
  }, [active, load]);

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

  return { active, expenses, save, remove, importRows };
}