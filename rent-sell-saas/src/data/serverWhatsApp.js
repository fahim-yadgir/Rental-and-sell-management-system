import { useCallback, useEffect, useState } from "react";
import { api } from "../api/client";

async function send(path, method, body) {
  const { csrfToken } = await api("/auth/me");
  return api(path, { method, body, csrf: csrfToken });
}

const shapeTx = (t) => ({
  id: t.id.slice(0, 8), date: new Date(t.createdAt).toISOString(), type: t.type,
  amount: t.amountPaise / 100, method: t.type === "Recharge" ? "Admin" : "Wallet", status: t.status,
});

function useServer(path, active) {
  const [data, setData] = useState(null);
  const load = useCallback(() => api(path).then(setData).catch(() => {}), [path]);
  useEffect(() => { if (active) load(); }, [active, load]);
  return [data, setData, load];
}

// The owner's wallet and message switches, kept on the server
export function useOwnerWhatsApp(active) {
  const [data, , load] = useServer("/whatsapp", active);
  if (!data) return null;
  return {
    config: data.config, balance: data.balancePaise / 100, tx: data.tx.map(shapeTx), prefs: data.automation,
    // Opens the Razorpay payment window
    recharge: async (rupees) => {
      const order = await send("/whatsapp/recharge", "POST", { amountPaise: Math.round(rupees * 100) });
      if (!window.Razorpay) {
        await new Promise((resolve, reject) => {
          const script = Object.assign(document.createElement("script"), { src: "https://checkout.razorpay.com/v1/checkout.js", onload: resolve, onerror: reject });
          document.body.appendChild(script);
        });
      }
      new window.Razorpay({
        key: order.keyId, order_id: order.orderId, amount: order.amountPaise, currency: "INR", name: "SaudaShift", description: "WhatsApp wallet recharge",
        handler: (r) => send("/whatsapp/recharge/verify", "POST", { orderId: r.razorpay_order_id, paymentId: r.razorpay_payment_id, signature: r.razorpay_signature }).then(load),
      }).open();
    },
    savePrefs: (prefs) => send("/whatsapp/settings", "PUT", { master: prefs.master, on: prefs.on }).then(load),
  };
}

export function useAdminWhatsApp(active) {
  const [data, setData, load] = useServer("/whatsapp-admin", active);
  return {
    data: data && { ...data, tx: data.tx.map(shapeTx) },
    saveConfig: async (config) => {
      setData((old) => ({ ...old, config }));
      await send("/whatsapp-admin/config", "PUT", config);
    },
    addMoney: (shopId, rupees) => send("/whatsapp-admin/wallet", "POST", {
      shopId, amountPaise: Math.round(rupees * 100), reference: crypto.randomUUID(),
    }).then(load),
  };
}