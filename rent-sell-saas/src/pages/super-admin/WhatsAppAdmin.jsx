import { PageHeader, pageStack } from "../../components/ui/common";
import { formInput } from "../../components/ui/classes";
import { useStored } from "../../data/store";
import { useAuth } from "../../context/AuthContext";
import { useAdminWhatsApp } from "../../data/serverWhatsApp";
import { defaultWaConfig, events, money } from "../../data/whatsapp";
import { card } from "../whatsapp/shared";

export default function WhatsAppAdmin() {
  const [localConfig, setLocalConfig] = useStored("waConfig", defaultWaConfig);
  const { user } = useAuth();
  const server = useAdminWhatsApp(!!user?.server);
  const config = server.data?.config ?? localConfig;
  const setConfig = (change) => {
    if (!user?.server) return setLocalConfig(change);
    if (server.data) server.saveConfig(change(config)).catch((error) => window.alert(error.message));
  };
  const [wallets] = useStored("waWallets", {});
  const set = (key, value) => setConfig((c) => ({ ...c, [key]: value }));
  const tx = server.data?.tx ?? Object.values(wallets).flatMap((w) => w.tx);

  const lists = [
    ["Shop-wise wallet balances", server.data ? server.data.shops.map((s) => `${s.name}: ${money((s.balancePaise ?? 0) / 100)}`) : Object.entries(wallets).map(([shop, w]) => `${shop}: ${money(w.balance)}`)],
    ["Recharge transactions", tx.filter((t) => t.type === "Recharge").map((t) => `${t.id}: ${money(t.amount)} (${t.status})`)],
    ["Message delivery status", []],
    ["Failed messages", []],
  ];

  return (
    <div className={pageStack}>
      <PageHeader title="WhatsApp Management" subtitle="Changes save automatically." />
      <section className={`${card} grid gap-3 sm:grid-cols-3`}>
        {[["plus", "Enable for PLUS"], ["pro", "Enable for PRO and Business"]].map(([key, label]) => (
          <label key={key} className="flex items-center gap-2 text-sm text-slate-700">
            <input type="checkbox" checked={config[key]} onChange={(e) => set(key, e.target.checked)} /> {label}
          </label>
        ))}
        <p className="text-sm text-slate-600">Messages sent: <strong>0</strong></p>
        {[["metaFee", "Meta fee per message (₹)"], ["serviceFee", "SaudaShift service fee (₹)"], ["lowBalance", "Low balance alert below (₹)"]].map(([key, label]) => (
          <label key={key} className="text-sm text-slate-600">
            {label}
            <input type="number" min="0" step="0.01" value={config[key]} onChange={(e) => set(key, Math.max(0, Number(e.target.value)))} className={`${formInput} mt-1`} />
          </label>
        ))}
      </section>
      {server.data && (
        <form className={`${card} flex flex-wrap gap-2`} onSubmit={(event) => {
          event.preventDefault();
          const { shop, amount } = event.target.elements;
          server.addMoney(shop.value, Number(amount.value)).then(() => { amount.value = ""; }).catch((error) => window.alert(error.message));
        }}>
          <select name="shop" aria-label="Shop" className={`${formInput} max-w-xs`} required>
            {server.data.shops.map((s) => <option key={s.shopId} value={s.shopId}>{s.name}</option>)}
          </select>
          <input name="amount" type="number" min="1" max="100000" aria-label="Amount in rupees" placeholder="Amount (₹)" className={`${formInput} max-w-40`} required />
          <button type="submit" className="rounded-md border border-slate-300 px-4 text-sm font-semibold">Add money</button>
        </form>
      )}
      <div className="grid gap-3 md:grid-cols-2">
        {lists.map(([title, rows]) => (
          <section key={title} className={card}>
            <h2 className="text-sm font-bold text-slate-800">{title}</h2>
            {rows.length ? rows.map((r) => <p key={r} className="mt-2 text-sm text-slate-600">{r}</p>) : <p className="mt-2 text-sm text-slate-400">No data yet.</p>}
          </section>
        ))}
      </div>
      <section className={card}>
        <h2 className="text-sm font-bold text-slate-800">Notification templates</h2>
        {events.map(([key, title, text]) => (
          <label key={key} className="mt-3 block text-sm text-slate-600">
            {title}
            <textarea rows="2" placeholder={text} value={config.templates[key] ?? ""} onChange={(e) => set("templates", { ...config.templates, [key]: e.target.value })} className={`${formInput} mt-1 h-auto py-2`} />
          </label>
        ))}
      </section>
    </div>
  );
}