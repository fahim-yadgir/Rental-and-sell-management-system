import DateFilter, { emptyDateFilter, inDateRange } from "../../components/ui/DateFilter";
import { useState } from "react";
import { PageHeader, pageStack, TableWrap, thClass, tdClass } from "../../components/ui/common";
import { btnPrimary, btnSecondary, btnDanger, formInput } from "../../components/ui/classes";
import { askConfirm } from "../../components/ui/Confirm";
import { getBranches, readList, writeList, saveBranch, deleteBranch } from "../../data/branches";
import { rentedUnits } from "../../data/shop";
import { useAuth } from "../../context/AuthContext";
import ServerBranches from "./ServerBranches";

const card = "rounded-xl border border-slate-200 bg-white p-4";
const money = (n) => `₹${Math.round(n).toLocaleString("en-IN")}`;
const sum = (list, key) => list.reduce((total, item) => total + Number(item[key] || 0), 0);

export default function Branches() {
  const { user } = useAuth();
  // Signed-in owners manage backend branches
  return user?.server ? <ServerBranches /> : <LocalBranches />;
}

function LocalBranches() {
  const [, setVersion] = useState(0);
  const [message, setMessage] = useState("");
  const [date, setDate] = useState(emptyDateFilter);
  const [move, setMove] = useState({ from: "", to: "", product: "", qty: 1 });
  const branches = getBranches();
  const done = (text) => { setMessage(text); setVersion((v) => v + 1); };
  const today = new Date().toLocaleDateString("en-CA");

  const report = branches.map((branch) => {
    const sales = readList("sales", branch.id).filter((s) => s.status !== "cancelled" && inDateRange(s.date, date));
    const rentals = readList("rentals", branch.id).filter((r) => !r.cancelled && inDateRange(r.date, date));
    const all = [...sales, ...rentals];
    return {
      name: branch.name,
      sales: sum(sales, "total"),
      rentals: sum(rentals, "total") - sum(rentals, "deposit"),
      due: all.reduce((t, r) => t + Math.max(0, r.total - r.paid), 0),
      expenses: sum(readList("expenses", branch.id).filter((e) => inDateRange(e.date, date)), "amount"),
    };
  });
  const totals = { name: "All branches" };
  for (const key of ["sales", "rentals", "due", "expenses"]) totals[key] = sum(report, key);

  const stock = readList("products", move.from);
  const staff = readList("staff", "");

  const moveStock = () => {
    const item = stock.find((p) => p.id === move.product);
    const qty = Number(move.qty);
    const free = item ? item.quantity - rentedUnits(readList("rentals", move.from), item.id, today, "9999-12-31", today) : 0;
    if (!item || move.from === move.to) return done("Choose a product and two different branches.");
    if (!Number.isInteger(qty) || qty < 1 || qty > free) return done(`You can move 1 to ${Math.max(0, free)} units.`);

    const target = readList("products", move.to);
    const match = target.find((p) => p.code === item.code);
    writeList("products", move.from, stock.map((p) => (p.id === item.id ? { ...p, quantity: p.quantity - qty } : p)));
    writeList("products", move.to, match
      ? target.map((p) => (p === match ? { ...p, quantity: p.quantity + qty } : p))
      : [{ ...item, quantity: qty }, ...target]);
    done(`Moved ${qty} × ${item.name}.`);
  };

  const select = (label, value, onChange, options) => (
    <label className="text-xs text-slate-600">
      {label}
      <select className={`${formInput} mt-1`} value={value} onChange={(e) => onChange(e.target.value)}>
        {options.map(([v, text]) => <option key={v} value={v}>{text}</option>)}
      </select>
    </label>
  );
  const branchOptions = branches.map((b) => [b.id, b.name]);

  return (
    <div className={pageStack}>
      <PageHeader title="Branches" subtitle="Manage branches, compare them and move stock or staff." />
      {message && <p role="status" className="text-sm text-slate-700">{message}</p>}

      <div className="grid gap-3 md:grid-cols-2">
        {branches.map((branch) => (
          <form key={branch.id} className={`${card} space-y-2`} onSubmit={(e) => {
            e.preventDefault();
            const data = Object.fromEntries(new FormData(e.currentTarget));
            if (branches.some((b) => b.id !== branch.id && b.name.toLowerCase() === data.name.trim().toLowerCase())) return done("That branch name is already used.");
            saveBranch(branch.id, data);
            done("Branch saved. Refresh to update the name in the header.");
          }}>
            {[["name", "Name"], ["address", "Address (on bills)"], ["phone", "Phone (on bills)"]].map(([key, label]) => (
              <label key={key} className="block text-xs text-slate-600">
                {label}
                <input name={key} required={key === "name"} defaultValue={branch[key] ?? ""} className={`${formInput} mt-1`} />
              </label>
            ))}
            <div className="flex gap-2">
              <button type="submit" className={btnSecondary}>Save</button>
              {branch.id && (
                <button type="button" className={btnDanger} onClick={async () => {
                  if (readList("rentals", branch.id).some((r) => !r.returned)) return done("Close this branch's open rentals first.");
                  if (await askConfirm(`Delete ${branch.name}? All its records will be permanently removed.`)) deleteBranch(branch.id);
                }}>Delete</button>
              )}
            </div>
          </form>
        ))}
      </div>

      <section className={card}>
        <h2 className="mb-2 text-sm font-bold text-slate-800">All-branches report</h2>
        <div className="mb-3"><DateFilter value={date} onChange={setDate} /></div>
        <TableWrap minWidth={600} headings={["Branch", "Sales", "Rentals", "Due", "Expenses"].map((h) => <th key={h} className={thClass}>{h}</th>)}>
          {[...report, totals].map((row) => (
            <tr key={row.name}>
              <td className={tdClass}>{row.name}</td>
              {["sales", "rentals", "due", "expenses"].map((key) => <td key={key} className={tdClass}>{money(row[key])}</td>)}
            </tr>
          ))}
        </TableWrap>
      </section>

      <section className={`${card} grid gap-3 sm:grid-cols-5 sm:items-end`}>
        {select("From", move.from, (from) => setMove({ ...move, from, product: "" }), branchOptions)}
        {select("Product", move.product, (product) => setMove({ ...move, product }), [["", "Choose"], ...stock.map((p) => [p.id, `${p.name} (${p.quantity})`])])}
        {select("To", move.to, (to) => setMove({ ...move, to }), branchOptions)}
        <label className="text-xs text-slate-600">
          Quantity
          <input type="number" min="1" value={move.qty} onChange={(e) => setMove({ ...move, qty: e.target.value })} className={`${formInput} mt-1`} />
        </label>
        <button type="button" className={btnPrimary} onClick={moveStock}>Move stock</button>
      </section>

      <section className={`${card} space-y-2`}>
        <h2 className="text-sm font-bold text-slate-800">Staff branch</h2>
        {staff.map((member) => (
          <div key={member.id}>
            {select(member.name, member.branchId ?? "", (branchId) => {
              writeList("staff", "", staff.map((m) => (m.id === member.id ? { ...m, branchId } : m)));
              done(`${member.name} moved. It applies at their next login.`);
            }, branchOptions)}
          </div>
        ))}
      </section>
    </div>
  );
}