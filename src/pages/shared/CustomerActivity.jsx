import { useStored } from "../../data/store";

const currency = (value) => `₹${Number(value || 0).toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
const formatDate = (value) => value ? new Date(`${value}T00:00:00`).toLocaleDateString("en-IN") : "—";

export default function CustomerActivity({ reference, customer, transactionType, onEditPaymentDate, onDeletePayment, readOnly = false }) {
  const [payments] = useStored("payments", []);
  const [activities] = useStored("customerActivities", []);
  const relatedPayments = payments.filter((item) => item.reference === reference && item.transactionType === transactionType);
  const relatedActivities = activities.filter((item) => item.reference === reference);

  return (
    <section className="mt-5 rounded-xl border border-slate-200 bg-white p-4">
      <h3 className="mb-3 text-sm font-bold text-slate-800">Customer Payment & Activity History</h3>
      <div className="mb-4">
        <p className="mb-2 text-xs font-semibold text-slate-600">Payments — {customer}</p>
        {relatedPayments.length ? relatedPayments.map((payment) => (
          <div key={payment.id} className="mb-2 grid grid-cols-1 items-center gap-2 rounded-lg bg-slate-50 p-3 sm:grid-cols-[1fr_130px_145px]">
            <div>
              <p className="text-xs font-semibold text-slate-800">{payment.type || "Customer Payment"} · {currency(payment.amount)}</p>
              <p className="text-[11px] text-slate-500">{payment.method} · {payment.status || "Completed"}</p>
            </div>
            <label className="text-[10px] font-semibold text-slate-500">Payment date
              <input type="date" value={payment.date || ""} onChange={(event) => onEditPaymentDate(payment, event.target.value)} className="mt-1 w-full rounded-md border border-slate-300 bg-white px-2 py-1.5 text-xs text-slate-700" />
            </label>
            {!readOnly && onDeletePayment && payment.type !== "Refund" && (
              <button type="button" onClick={() => onDeletePayment(payment)} className="rounded-md border border-red-200 px-3 py-2 text-xs font-semibold text-red-600 hover:bg-red-50">Delete payment</button>
            )}
          </div>
        )) : <p className="text-xs text-slate-500">No payment entries found.</p>}
      </div>
      <div>
        <p className="mb-2 text-xs font-semibold text-slate-600">Activity description — {customer}</p>
        {relatedActivities.length ? (
          <div className="space-y-2">
            {relatedActivities.map((item) => (
              <div key={item.id} className="rounded-lg border border-slate-100 px-3 py-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-slate-800">{item.action}</span>
                  <span className="text-[10px] text-slate-500">{formatDate(item.date)} · {item.actor}</span>
                </div>
                <p className="mt-1 text-xs text-slate-600">{item.description}</p>
              </div>
            ))}
          </div>
        ) : <p className="text-xs text-slate-500">No activity recorded for this transaction yet.</p>}
      </div>
    </section>
  );
}