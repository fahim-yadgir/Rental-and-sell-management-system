import { useState } from "react";
import Modal from "../../components/ui/Modal";
import FormGroup from "../../components/ui/FormGroup";
import { btnPrimary, btnSecondary, btnDanger, formInput } from "../../components/ui/classes";
import {
  PageHeader, SearchBox, StatusBadge, TableWrap, FormActions,
  pageStack, panelClass, toolbarClass, selectClass, rowClass, tdClass,
} from "../../components/ui/common";
import { askConfirm } from "../../components/ui/Confirm";
import { useServerAdminShops } from "../../data/serverAdminShops";

const emptyShop = { shopName: "", ownerName: "", email: "", phone: "" };
const FIELDS = [["shopName", "Shop name", "text"], ["ownerName", "Owner name", "text"], ["email", "Owner email", "email"], ["phone", "Owner mobile (10 digits)", "tel"]];

export default function ServerShops() {
  const [message, setMessage] = useState("");
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("all");
  const [form, setForm] = useState(null); // new shop
  const [planFor, setPlanFor] = useState(null);
  const [plan, setPlan] = useState({ planId: "", status: "active", days: 30 });
  const [busy, setBusy] = useState(false);
  const server = useServerAdminShops(setMessage);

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

  const text = search.trim().toLowerCase();
  const shown = server.shops.filter(
    (s) => (status === "all" || s.status === status) && `${s.name} ${s.owner} ${s.email} ${s.phone}`.toLowerCase().includes(text)
  );

  const toggleStatus = async (shop) => {
    const suspend = shop.status === "active";
    if (!(await askConfirm(`${suspend ? "Suspend" : "Activate"} ${shop.name}?`))) return;
    await attempt(() => server.setStatus(shop, suspend ? "suspended" : "active"), `${shop.name} ${suspend ? "suspended" : "activated"}.`);
  };

  const openPlan = (shop) => {
    setMessage("");
    setPlan({ planId: server.plans.find((p) => p.name === shop.plan)?.id ?? "", status: "active", days: 30 });
    setPlanFor(shop);
  };

  const savePlan = async (event) => {
    event.preventDefault();
    if (await attempt(() => server.assign(planFor, { ...plan, days: Number(plan.days) }), `Plan updated for ${planFor.name}.`)) setPlanFor(null);
  };

  const cancelPlan = async () => {
    if (!(await askConfirm(`Cancel the subscription of ${planFor.name}? It moves to Basic.`))) return;
    if (await attempt(() => server.cancelPlan(planFor), `${planFor.name} is now on Basic.`)) setPlanFor(null);
  };

  const addShop = async (event) => {
    event.preventDefault();
    const details = Object.fromEntries(Object.entries(form).map(([key, value]) => [key, value.trim()]));
    if (await attempt(() => server.create(details), "Shop created. The owner signs in with a code sent to their email.")) setForm(null);
  };

  return (
    <div className={pageStack}>
      <PageHeader title="Shops" subtitle={`${server.shops.length} registered shops`}>
        <button className={btnPrimary} onClick={() => { setMessage(""); setForm(emptyShop); }}>Add Shop</button>
      </PageHeader>

      {message && <p role="status" className="text-sm text-blue-700">{message}</p>}

      <section className={panelClass}>
        <div className={toolbarClass}>
          <SearchBox value={search} onChange={setSearch} placeholder="Search shop, owner, email or phone..." />
          <select className={selectClass} value={status} onChange={(e) => setStatus(e.target.value)}>
            <option value="all">All statuses</option>
            <option value="active">Active</option>
            <option value="suspended">Suspended</option>
          </select>
        </div>

        <TableWrap minWidth={900} headings={["Shop", "Owner", "Plan", "Staff", "Joined", "Status", "Actions"]}>
          {shown.map((shop) => (
            <tr key={shop.id} className={rowClass}>
              <td className={tdClass}>{shop.name}</td>
              <td className={tdClass}>{shop.owner}<br />{shop.email}<br />{shop.phone}</td>
              <td className={tdClass}>{shop.plan}</td>
              <td className={tdClass}>{shop.staff}</td>
              <td className={tdClass}>{shop.joined}</td>
              <td className={tdClass}>
                <StatusBadge tone={shop.status === "active" ? "green" : "red"}>{shop.status === "active" ? "Active" : "Suspended"}</StatusBadge>
              </td>
              <td className={tdClass}>
                <div className="flex gap-2">
                  <button className={btnSecondary} onClick={() => openPlan(shop)}>Plan</button>
                  <button className={shop.status === "active" ? btnDanger : btnSecondary} disabled={busy} onClick={() => toggleStatus(shop)}>
                    {shop.status === "active" ? "Suspend" : "Activate"}
                  </button>
                </div>
              </td>
            </tr>
          ))}
        </TableWrap>
        {!shown.length && <p className="p-4 text-sm text-slate-500">{server.loading ? "Loading…" : "No shops found."}</p>}
      </section>

      {form && (
        <Modal title="Add Shop" subtitle="Create a shop and its owner account." onClose={() => setForm(null)}>
          <form className="flex flex-col gap-3" onSubmit={addShop}>
            {FIELDS.map(([key, label, type]) => (
              <FormGroup key={key} label={`${label} *`}>
                <input required type={type} value={form[key]} onChange={(e) => setForm({ ...form, [key]: e.target.value })} className={formInput} />
              </FormGroup>
            ))}
            {message && <p role="alert" className="text-xs text-red-600">{message}</p>}
            <FormActions onCancel={() => setForm(null)} submitLabel={busy ? "Saving…" : "Create Shop"} />
          </form>
        </Modal>
      )}

      {planFor && (
        <Modal title={`Plan for ${planFor.name}`} subtitle={`Current plan: ${planFor.plan}`} onClose={() => setPlanFor(null)}>
          <form className="flex flex-col gap-3" onSubmit={savePlan}>
            <FormGroup label="Plan *">
              <select required value={plan.planId} onChange={(e) => setPlan({ ...plan, planId: e.target.value })} className={formInput}>
                <option value="">Choose</option>
                {server.plans.filter((p) => p.active).map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
              </select>
            </FormGroup>
            <FormGroup label="Type">
              <select value={plan.status} onChange={(e) => setPlan({ ...plan, status: e.target.value })} className={formInput}>
                <option value="active">Paid</option>
                <option value="trial">Trial</option>
              </select>
            </FormGroup>
            <FormGroup label="Days *">
              <input required type="number" min="1" max="730" value={plan.days} onChange={(e) => setPlan({ ...plan, days: e.target.value })} className={formInput} />
            </FormGroup>
            {message && <p role="alert" className="text-xs text-red-600">{message}</p>}
            <FormActions onCancel={() => setPlanFor(null)} submitLabel="Save Plan" />
            <button type="button" className={btnDanger} onClick={cancelPlan}>Cancel subscription</button>
          </form>
        </Modal>
      )}
    </div>
  );
}