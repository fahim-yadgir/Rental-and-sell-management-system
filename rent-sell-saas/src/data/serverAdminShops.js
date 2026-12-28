// Shops, plans and subscriptions for the Super Admin
import { useCallback, useEffect, useState } from "react";
import { api } from "../api/client";

async function send(path, method, body) {
  const { csrfToken } = await api("/auth/me");
  return api(path, { method, body, csrf: csrfToken, key: crypto.randomUUID() });
}

const fromServer = ({ shop, owner, planName, staffCount }) => ({
  id: shop.id, name: shop.name, owner: owner.name, email: owner.email, phone: owner.phone,
  plan: planName ?? "Basic", staff: staffCount, status: shop.status,
  joined: new Date(shop.createdAt).toLocaleDateString("en-CA"),
});

export function useServerAdminShops(onError) {
  const [data, setData] = useState({ shops: [], plans: [] });
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    const rows = [];
    for (let offset = 0; ; offset += 100) {
      const page = await api(`/admin/shops?limit=100&offset=${offset}`);
      rows.push(...page);
      if (page.length < 100) break;
    }
    setData({ shops: rows.map(fromServer), plans: await api("/admin/plans") });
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
    create: (details) => run(() => send("/admin/shops", "POST", details)),
    setStatus: (shop, status) => run(() => send(`/admin/shops/${shop.id}`, "PATCH", { status })),
    assign: (shop, subscription) => run(() => send(`/admin/shops/${shop.id}/subscription`, "POST", subscription)),
    cancelPlan: (shop) => run(() => send(`/admin/shops/${shop.id}/subscription`, "DELETE")),
  };
}