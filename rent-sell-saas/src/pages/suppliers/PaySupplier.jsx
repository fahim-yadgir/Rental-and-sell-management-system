import { round2 } from "../../utils/format";
import { askConfirm } from "../../components/ui/Confirm";
import { useState } from "react";
import { supplierPaymentMessage } from "../../data/messages";
import Modal from "../../components/ui/Modal";
import FormGroup from "../../components/ui/FormGroup";
import { btnPrimary, btnSecondary, formInput } from "../../components/ui/classes";
import { useStored } from "../../data/store";
import { useAddPayment } from "../../data/shop";
import { initialPurchases } from "../../data/sampleData";

const money = (n) => `₹${Number(n).toLocaleString("en-IN")}`;
const clean = (text) => String(text ?? "").trim().toLowerCase();

export default function PaySupplier({ supplier, setSuppliers, onClose, onPaid, onPay }) {
  const [purchases, setPurchases] = useStored("purchases", initialPurchases);
  const addPayment = useAddPayment();
  const [amount, setAmount] = useState(String(round2(supplier.outstanding)));
  const [method, setMethod] = useState("Cash");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const value = round2(amount);
  const valid = value > 0 && value <= round2(supplier.outstanding);

  const submit = async (event) => {
    event.preventDefault();
    if (!valid) return;

    if (!(await askConfirm(`Pay ₹${value} to ${supplier.name}?`))) return;

    if (onPay) {
      setBusy(true);
      try {
        await onPay(supplier, value, method);
      } catch (e) {
        setError(e.message);
        setBusy(false);
        return;
      }
      onPaid(`${money(value)} paid to ${supplier.name}.`, supplierPaymentMessage(supplier, value, method));
      onClose();
      return;
    }

    const payment = { party: supplier.name, transactionType: "Purchase", type: "Supplier Payment", method };
    let left = value;
    const paidNow = new Map();

    // Settle this supplier's unpaid bills, oldest first
    purchases
      .filter(
        (p) =>
          clean(p.supplier) === clean(supplier.name) ||
          (supplier.phone && clean(p.phone) === clean(supplier.phone))
      )
      .sort((a, b) => a.date.localeCompare(b.date))
      .forEach((p) => {
        const part = round2(Math.min(left, p.total - p.paid));
        if (part <= 0) return;
        left = round2(left - part);
        paidNow.set(p.id, part);
        addPayment({ ...payment, reference: p.id, amount: part });
      });

    setPurchases((previous) =>
      previous.map((p) => {
        if (!paidNow.has(p.id)) return p;
        const paid = round2(p.paid + paidNow.get(p.id));
        return { ...p, paid, status: paid >= p.total - 0.005 ? "Paid" : "Partial" };
      })
    );

    // Anything left belongs to the older balance saved on the supplier
    if (left > 0) {
      setSuppliers((previous) =>
        previous.map((s) =>
          s.id === supplier.id
            ? { ...s, outstanding: round2(s.outstanding - left), paidAmount: round2(s.paidAmount + left) }
            : s
        )
      );
      addPayment({ ...payment, reference: supplier.id, amount: left });
    }

    onPaid(`${money(value)} paid to ${supplier.name}.`, supplierPaymentMessage(supplier, value, method));
    onClose();
  };

  return (
    <Modal title="Pay Supplier" subtitle={`${supplier.name} · Outstanding ${money(supplier.outstanding)}`} onClose={onClose}>
      <form className="grid grid-cols-1 gap-4" onSubmit={submit}>
        <FormGroup label="Amount">
          <input type="number" min="0.01" step="0.01" max={round2(supplier.outstanding)} required value={amount} onChange={(e) => setAmount(e.target.value)} className={formInput} />
        </FormGroup>

        <FormGroup label="Payment Method">
          <select value={method} onChange={(e) => setMethod(e.target.value)} className={formInput}>
            <option>Cash</option>
            <option>Online</option>
          </select>
        </FormGroup>

        {error && <p role="alert" className="text-xs text-red-600">{error}</p>}

        {valid && <p className="text-xs text-slate-500">Balance after payment: {money(round2(supplier.outstanding - value))}</p>}

        <div className="flex justify-end gap-2.5 border-t border-slate-200 pt-3">
          <button type="button" className={btnSecondary} onClick={onClose}>Cancel</button>
          <button type="submit" className={btnPrimary} disabled={!valid || busy}>Pay Now</button>
        </div>
      </form>
    </Modal>
  );
}