// Payments from the backend, shaped like the Payments page expects
import { useCallback, useEffect, useState } from "react";
import { api } from "../api/client";
import { loadBranches } from "./serverBranch";
import { useAuth } from "../context/AuthContext";

const METHODS = { Cash: "cash", Online: "online", UPI: "upi", Card: "card", "Bank Transfer": "bank" };
const LABELS = Object.fromEntries(Object.entries(METHODS).map(([label, value]) => [value, label]));
const KINDS = { "Customer Payment": ["in", "payment"], "Supplier Payment": ["out", "supplier"], Refund: ["out", "refund"] };
const TRANSACTIONS = { sale: "Sales", rental: "Rental", purchase: "Purchase", manual: "Other" };
const day = (time) => new Date(time).toLocaleDateString("en-CA");

function typeOf(p) {
  if (p.refType === "expense") return "Expense";
  if (p.kind === "refund" || p.kind === "deposit_refund") return "Refund";
  return p.direction === "out" ? "Supplier Payment" : "Customer Payment";
}

function shape(p) {
  const expense = p.refType === "expense";
  const byStaff = p.collectorRole === "staff" && p.direction === "in";
  return {
    id: `PAY-${p.id.slice(0, 8).toUpperCase()}`, serverId: p.id,
    party: (expense ? p.expenseTitle || p.expenseCategory : p.party || p.customerName || p.supplierName) || "Walk-in",
    phone: p.customerPhone || p.supplierPhone || "",
    type: typeOf(p), transactionType: expense ? p.expenseCategory : TRANSACTIONS[p.refType],
    reference: p.reference || p.billNumber || "",
    amount: p.amountPaise / 100, date: (expense && p.expenseDate) || day(p.createdAt),
    method: LABELS[p.method] ?? p.method, status: "Completed", notes: p.note,
    // Only payments typed in here can be changed; the rest belong to a bill or expense
    fromExpense: expense, locked: p.refType !== "manual",
    ...(byStaff && {
      collectedBy: p.collectedBy, collectedByName: p.collectorName, collectedAt: p.createdAt,
      verificationStatus: p.verifiedAt ? "Verified" : "Pending Handover",
    }),
  };
}

async function send(path, method, body) {
  const { csrfToken } = await api("/auth/me");
  return api(path, { method, body, csrf: csrfToken, key: crypto.randomUUID() });
}

export function useServerPayments(onError) {
  const { user } = useAuth();
  const active = !!user?.server && user.role === "owner";
  const [payments, setPayments] = useState([]);

  const load = useCallback(async () => {
    const rows = [];
    for (let offset = 0; ; offset += 50) {
      const { items } = await api(`/payments?include=details&limit=50&offset=${offset}`);
      rows.push(...items);
      if (items.length < 50) break;
    }
    // A deposit used to pay a bill moves no money
    setPayments(rows.filter((p) => p.method !== "deposit").map(shape));
  }, []);

  useEffect(() => {
    if (active) load().catch((error) => onError(error.message));
  }, [active, load]);

  async function run(action) {
    try {
      await action();
    } finally {
      await load();
    }
  }

  const save = (form, editing) => run(async () => {
    const [direction, kind] = KINDS[form.type] ?? KINDS["Customer Payment"];
    const body = {
      direction, kind, amountPaise: Math.round(form.amount * 100), method: METHODS[form.method] ?? form.method,
      party: form.party, reference: form.reference, notes: form.notes,
    };
    // An unchanged date is not sent, so the original time is kept
    if (form.date !== editing?.date) body.date = form.date;
    if (editing) await send(`/payments/${editing.serverId}`, "PATCH", body);
    else await send("/payments", "POST", { ...body, branchId: (await loadBranches()).branchId });
  });
  const remove = (payment) => run(() => send(`/payments/${payment.serverId}`, "DELETE"));
  const verify = (payment) => run(() => send(`/payments/${payment.serverId}/verify`, "POST", {}));

  return { active, payments, save, remove, verify };
}