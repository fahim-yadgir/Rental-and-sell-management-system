// Branch management and branch-wise figures from the backend
import { useCallback, useEffect, useState } from "react";
import { api } from "../api/client";
import { BRANCH_KEY, fetchAll } from "./serverBranch";

async function send(path, method, body) {
  const { csrfToken } = await api("/auth/me");
  return api(path, { method, body, csrf: csrfToken, key: crypto.randomUUID() });
}

export function useServerBranchAdmin(onError) {
  const [data, setData] = useState({ branches: [], products: [], sales: [], rentals: [], expenses: [] });
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    const [branches, products, sales, rentals, expenses] = await Promise.all([
      api("/branches"), fetchAll("/products"), fetchAll("/sales"), fetchAll("/rentals"), fetchAll("/expenses"),
    ]);
    setData({ branches, products, sales, rentals, expenses });
  }, []);

  useEffect(() => {
    load().catch((error) => onError(error.message)).finally(() => setLoading(false));
  }, [load]);

  async function run(action) {
    try {
      await action();
    } finally {
      await load();
    }
  }

  return {
    ...data, loading,
    add: (details) => run(() => send("/branches", "POST", details)),
    save: (id, details) => run(() => send(`/branches/${id}`, "PATCH", details)),
    remove: (id) => run(async () => {
      await send(`/branches/${id}`, "DELETE");
      if (localStorage.getItem(BRANCH_KEY) === id) localStorage.removeItem(BRANCH_KEY);
    }),
    transfer: (move) => run(() => send("/inventory/transfer", "POST", move)),
  };
}