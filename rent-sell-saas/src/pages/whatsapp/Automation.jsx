import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { ArrowLeft, MessageCircle } from "lucide-react";
import { PageHeader, pageStack } from "../../components/ui/common";
import { btnPrimary, btnSecondary, btnDanger, formInput } from "../../components/ui/classes";
import { useStored } from "../../data/store";
import { events, money } from "../../data/whatsapp";
import { card, useShop, LowBalance, Locked } from "./shared";

function Switch({ label, on, disabled, onClick }) {
  return (
    <button type="button" role="switch" aria-checked={on} aria-label={label} disabled={disabled} onClick={onClick}
      className={`h-6 w-11 shrink-0 rounded-full p-0.5 disabled:opacity-40 ${on ? "bg-green-500" : "bg-slate-300"}`}>
      <span className={`block h-5 w-5 rounded-full bg-white transition ${on ? "translate-x-5" : ""}`} />
    </button>
  );
}

export default function Automation() {
  const navigate = useNavigate();
  const { shop, plan, wallet, allowed } = useShop();
  const [all, setAll] = useStored("waPrefs", {});
  const [confirm, setConfirm] = useState(false);
  const [notice, setNotice] = useState("");
  const [number, setNumber] = useState("");

  if (!allowed) return <Locked plan={plan} />;

  const prefs = all[shop] ?? { master: false, on: {} };
  const save = (change, message) => {
    setAll((previous) => ({ ...previous, [shop]: { ...prefs, ...change } }));
    setNotice(message);
  };

  return (
    <div className={pageStack}>
      <button type="button" className={`${btnSecondary} self-start`} onClick={() => navigate(-1)}><ArrowLeft size={16} /> Back</button>
      <PageHeader title="WhatsApp Automation" subtitle="Manage automated WhatsApp notifications for your shop." />
      <p className="text-xs text-slate-500">Preview: preferences are saved, but no messages are sent until the backend is connected.</p>
      {wallet.low && <LowBalance />}

      <section className={`${card} flex flex-wrap items-center justify-between gap-3`}>
        <div className="text-sm text-slate-600">
          <p className="text-2xl font-bold text-slate-800">{money(wallet.balance)}</p>
          {money(wallet.rate)} per message · about {wallet.remaining.toLocaleString("en-IN")} messages remaining
        </div>
        <button type="button" className={btnPrimary} onClick={() => navigate("/whatsapp-wallet")}>Recharge</button>
      </section>

      {plan !== "Plus" && (
        <section className={card}>
          <h2 className="text-sm font-bold text-slate-800">Your WhatsApp Business number</h2>
          <p className="mt-1 text-sm text-slate-600">Status: Not connected · Connected number: none</p>
          <div className="mt-2 flex flex-wrap gap-2">
            <input aria-label="WhatsApp number" inputMode="tel" placeholder="10-digit number" value={number} onChange={(e) => setNumber(e.target.value)} className={`${formInput} max-w-xs`} />
            <button type="button" className={btnSecondary}
              onClick={() => setNotice(/^[6-9]\d{9}$/.test(number) ? "Meta connection is not available yet. The number was not connected." : "Enter a valid 10-digit mobile number.")}>
              Connect
            </button>
          </div>
        </section>
      )}

      <section className={`${card} flex items-center gap-3`}>
        <MessageCircle className="text-green-600" />
        <div className="mr-auto">
          <h2 className="text-sm font-bold text-slate-800">WhatsApp Automation</h2>
          <p className="text-xs text-slate-500">Master switch for all automated WhatsApp notifications.</p>
          {!prefs.master && <p className="mt-1 text-xs font-semibold text-amber-700">Automation is disabled.</p>}
        </div>
        <Switch label="WhatsApp Automation" on={prefs.master}
          onClick={() => (prefs.master ? setConfirm(true) : save({ master: true }, "Automation enabled."))} />
      </section>

      {confirm && (
        <div role="alertdialog" className="flex flex-wrap items-center gap-2 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-slate-700">
          <span className="mr-auto">Turn off all automated notifications?</span>
          <button type="button" className={btnSecondary} onClick={() => setConfirm(false)}>Cancel</button>
          <button type="button" className={btnDanger} onClick={() => { save({ master: false }, "Automation disabled."); setConfirm(false); }}>Turn off</button>
        </div>
      )}
      {notice && <p role="status" className="text-sm text-slate-700">{notice}</p>}

      <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
        {events.map(([key, title, text]) => (
          <section key={key} className={`${card} flex items-center gap-3`}>
            <MessageCircle size={18} className="shrink-0 text-green-600" />
            <div className="mr-auto">
              <h3 className="text-sm font-semibold text-slate-800">{title}</h3>
              <p className="text-xs text-slate-500">{text}</p>
            </div>
            <Switch label={title} disabled={!prefs.master} on={prefs.master && !!prefs.on[key]}
              onClick={() => save({ on: { ...prefs.on, [key]: !prefs.on[key] } }, `${title} ${prefs.on[key] ? "off" : "on"}.`)} />
          </section>
        ))}
      </div>
    </div>
  );
}