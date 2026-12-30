import { useState } from "react";
import { RefreshCw, Wallet as WalletIcon } from "lucide-react";
import { PageHeader, pageStack, EmptyState, TableWrap, thClass, tdClass, selectClass } from "../../components/ui/common";
import { btnPrimary, btnSecondary, formInput } from "../../components/ui/classes";
import DateFilter, { emptyDateFilter, inDateRange } from "../../components/ui/DateFilter";
import { money } from "../../data/whatsapp";
import { card, useShop, LowBalance, Locked } from "./shared";

export default function Wallet() {
  const { plan, wallet, allowed } = useShop();
  const [amount, setAmount] = useState("500");
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);
  const [type, setType] = useState("All");
  const [date, setDate] = useState(emptyDateFilter);

  if (!allowed) return <Locked plan={plan} />;

  const value = Number(amount);
  const valid = value >= 100 && value <= 10000;
  const rows = wallet.tx.filter((t) => (type === "All" || t.type === type) && inDateRange(t.date.slice(0, 10), date));
  const refresh = () => {
    setBusy(true);
    setTimeout(() => { setBusy(false); setNotice("Wallet refreshed."); }, 500);
  };

  return (
    <div className={pageStack}>
      <PageHeader title="WhatsApp Wallet" subtitle="Messages are sent using the connected SaudaShift WhatsApp number or shop's own number.">
        <button type="button" aria-label="Refresh wallet" className={btnSecondary} onClick={refresh}>
          <RefreshCw size={16} className={busy ? "animate-spin" : ""} />
        </button>
      </PageHeader>
      {wallet.low && <LowBalance />}

      <section className={card}>
        <p className="flex items-center gap-2 text-sm text-slate-500"><WalletIcon size={18} className="text-green-600" /> Available Balance</p>
        <p className="mt-2 text-3xl font-bold text-slate-800">{money(wallet.balance)}</p>
        <p className="mt-1 text-sm text-slate-600">Rate: {money(wallet.rate)} per message · about {wallet.remaining.toLocaleString("en-IN")} messages</p>
        <p className="mt-2 text-xs text-slate-500">
          Meta fee {money(wallet.config.metaFee)} + SaudaShift fee {money(wallet.config.serviceFee)}. Each automated message is charged to this wallet.
        </p>
      </section>

      <section className={card}>
        <h2 className="text-base font-bold text-slate-800">Recharge Wallet</h2>
        <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-4">
          {[100, 500, 1000, 2000].map((n) => (
            <button key={n} type="button" onClick={() => setAmount(String(n))}
              className={`rounded-lg border py-3 text-sm font-semibold ${value === n ? "border-blue-600 bg-blue-50 text-blue-700" : "border-slate-200 text-slate-700"}`}>
              {money(n)}
            </button>
          ))}
        </div>
        <label className="mt-3 block text-sm text-slate-600">
          Custom amount (₹100 to ₹10,000)
          <input type="number" min="100" max="10000" value={amount} onChange={(e) => setAmount(e.target.value)} className={`${formInput} mt-1`} />
        </label>
        {!valid && <p className="mt-1 text-xs text-red-600">Enter an amount from ₹100 to ₹10,000.</p>}
        <button type="button" disabled={!valid} className={`${btnPrimary} mt-3 disabled:opacity-50`}
          onClick={() => (wallet.recharge
            ? wallet.recharge(value).catch((error) => setNotice(error.message || "Could not open the payment window."))
            : setNotice("Sign in to the server to recharge."))}>
          Pay {valid ? money(value) : ""}
        </button>
      </section>
      {notice && <p role="status" className="text-sm text-slate-700">{notice}</p>}

      <section className={card}>
        <div className="mb-3 flex flex-wrap items-center gap-2">
          <h2 className="mr-auto text-base font-bold text-slate-800">Transaction History</h2>
          <select aria-label="Transaction type" className={selectClass} value={type} onChange={(e) => setType(e.target.value)}>
            {["All", "Recharge", "Message Deduction", "Refund"].map((t) => <option key={t}>{t}</option>)}
          </select>
          <DateFilter value={date} onChange={setDate} />
        </div>
        {rows.length ? (
          <TableWrap minWidth={720} headings={["Date and time", "Transaction ID", "Type", "Amount", "Status", "Method"].map((h) => <th key={h} className={thClass}>{h}</th>)}>
            {rows.map((t) => (
              <tr key={t.id}>
                {[new Date(t.date).toLocaleString("en-IN"), t.id, t.type, money(t.amount), t.status, t.method].map((v, i) => <td key={i} className={tdClass}>{v}</td>)}
              </tr>
            ))}
          </TableWrap>
        ) : <EmptyState icon={WalletIcon} title="No transactions" text="Recharges, deductions and refunds will appear here." />}
      </section>
    </div>
  );
}