import { useState } from "react";
import { Link } from "react-router-dom";
import DateFilter, { emptyDateFilter, inDateRange } from "../../components/ui/DateFilter";
import { PageHeader, pageStack, TableWrap, tdClass } from "../../components/ui/common";
import { btnPrimary, btnSecondary, btnDanger, formInput } from "../../components/ui/classes";
import { askConfirm } from "../../components/ui/Confirm";
import { useServerBranchAdmin } from "../../data/serverBranchAdmin";

const card = "rounded-xl border border-slate-200 bg-white p-4";
const money = (paise) => `₹${Math.round(paise / 100).toLocaleString("en-IN")}`;
const day = (time) => new Date(time).toLocaleDateString("en-CA");
const FIELDS = [["name", "Name"], ["address", "Address (on bills)"], ["phone", "Phone (on bills)"]];

function BranchForm({ branch, submit, onSave, onDelete }) {
  return (
    <form
      className={`${card} flex flex-col gap-2`}
      onSubmit={async (e) => {
        e.preventDefault();
        const form = e.currentTarget;
        const details = Object.fromEntries([...new FormData(form)].map(([key, value]) => [key, value.trim()]));
        if ((await onSave(details)) && !branch) form.reset();
      }}
    >
      <strong className="text-sm">{branch ? branch.name : "New branch"}</strong>
      {FIELDS.map(([key, label]) => (
        <label key={key} className="text-xs text-slate-600">
          {label}
          <input name={key} defaultValue={branch?.[key] ?? ""} required={key === "name"} minLength={key === "name" ? 2 : undefined} className={formInput} />
        </label>
      ))}
      <div className="flex gap-2">
        <button className={btnPrimary}>{submit}</button>
        {onDelete && <button type="button" className={btnDanger} onClick={onDelete}>Delete</button>}
      </div>
    </form>
  );
}

export default function ServerBranches() {
  const [message, setMessage] = useState("");
  const [date, setDate] = useState(emptyDateFilter);
  const [move, setMove] = useState({ fromBranchId: "", toBranchId: "", productId: "", quantity: 1 });
  const [busy, setBusy] = useState(false);
  const server = useServerBranchAdmin(setMessage);
  const { branches, products } = server;

  const attempt = async (action, done) => {
    setBusy(true);
    try {
      await action();
      setMessage(done);
      return true;
    } catch (error) {
      setMessage(error.message);
      return false;
    } finally {
      setBusy(false);
    }
  };

  const report = branches.map((branch) => {
    const mine = (list) => list.filter((r) => r.branchId === branch.id && r.status !== "cancelled");
    const sales = mine(server.sales).filter((s) => inDateRange(day(s.createdAt), date));
    const rentals = mine(server.rentals).filter((r) => inDateRange(day(r.createdAt), date));
    const total = (list, value) => list.reduce((sum, item) => sum + value(item), 0);
    return {
      name: branch.name,
      sales: total(sales, (s) => s.totalPaise),
      rentals: total(rentals, (r) => r.totalPaise),
      due: total([...sales, ...rentals], (b) => Math.max(0, b.totalPaise - b.paidPaise)),
      expenses: total(server.expenses.filter((e) => e.branchId === branch.id && inDateRange(e.date, date)), (e) => e.amountPaise),
    };
  });
  const totals = { name: "All branches" };
  for (const key of ["sales", "rentals", "due", "expenses"]) totals[key] = report.reduce((sum, row) => sum + row[key], 0);

  const onHand = (product) => product.stock.find((row) => row.branchId === move.fromBranchId)?.onHand ?? 0;
  const stock = products.filter((p) => onHand(p) > 0);

  const moveStock = async () => {
    const product = stock.find((p) => p.id === move.productId);
    const quantity = Number(move.quantity);
    if (!product || !move.toBranchId || move.fromBranchId === move.toBranchId) return setMessage("Choose a product and two different branches.");
    if (!Number.isInteger(quantity) || quantity < 1 || quantity > onHand(product)) return setMessage(`You can move 1 to ${onHand(product)} units.`);
    if (!(await askConfirm(`Move ${quantity} × ${product.name}?`))) return;
    await attempt(() => server.transfer({ ...move, quantity }), `Moved ${quantity} × ${product.name}.`);
  };

  const select = (label, value, onChange, options) => (
    <label className="text-xs text-slate-600">
      {label}
      <select value={value} onChange={(e) => onChange(e.target.value)} className={formInput}>
        <option value="">Choose</option>
        {options.map(([v, text]) => <option key={v} value={v}>{text}</option>)}
      </select>
    </label>
  );
  const branchOptions = branches.map((b) => [b.id, b.name]);

  return (
    <div className={pageStack}>
      <PageHeader title="Branches" subtitle="Manage branches, compare them and move stock." />

      {message && <p role="status" className="text-sm text-blue-700">{message}</p>}
      {server.loading && <p className="text-sm text-slate-500">Loading…</p>}

      <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
        {branches.map((branch) => (
          <BranchForm
            key={branch.id}
            branch={branch}
            submit="Save"
            onSave={(details) => attempt(() => server.save(branch.id, details), "Branch saved.")}
            onDelete={async () => {
              if (await askConfirm(`Delete ${branch.name}?`)) await attempt(() => server.remove(branch.id), "Branch deleted.");
            }}
          />
        ))}
        <BranchForm submit="Add branch" onSave={(details) => attempt(() => server.add(details), "Branch added.")} />
      </div>

      <section className={card}>
        <h2 className="mb-2 text-sm font-bold">Branch comparison</h2>
        <DateFilter value={date} onChange={setDate} />
        <TableWrap minWidth={600} headings={["Branch", "Sales", "Rentals", "Due", "Expenses"]}>
          {[...report, totals].map((row) => (
            <tr key={row.name}>
              <td className={tdClass}>{row.name}</td>
              <td className={tdClass}>{money(row.sales)}</td>
              <td className={tdClass}>{money(row.rentals)}</td>
              <td className={tdClass}>{money(row.due)}</td>
              <td className={tdClass}>{money(row.expenses)}</td>
            </tr>
          ))}
        </TableWrap>
      </section>

      <section className={`${card} grid gap-3 md:grid-cols-5`}>
        <h2 className="text-sm font-bold md:col-span-5">Move stock</h2>
        {select("From", move.fromBranchId, (fromBranchId) => setMove({ ...move, fromBranchId, productId: "" }), branchOptions)}
        {select("Product", move.productId, (productId) => setMove({ ...move, productId }), stock.map((p) => [p.id, `${p.name} (${onHand(p)})`]))}
        {select("To", move.toBranchId, (toBranchId) => setMove({ ...move, toBranchId }), branchOptions)}
        <label className="text-xs text-slate-600">
          Quantity
          <input type="number" min="1" value={move.quantity} onChange={(e) => setMove({ ...move, quantity: e.target.value })} className={formInput} />
        </label>
        <button type="button" disabled={busy} className={`${btnSecondary} self-end`} onClick={moveStock}>Move</button>
      </section>

      <p className="text-xs text-slate-500">
        To change which branches a staff member can use, open the <Link to="/staff" className="text-blue-600">Staff page</Link>.
      </p>
    </div>
  );
}