// Super Admin screens (and the owner's support screen) that use the backend
import { useCallback, useEffect, useState } from "react";
import { api } from "../../api/client";
import { btnPrimary, btnSecondary, btnDanger, formInput } from "../../components/ui/classes";
import { PageHeader, TableWrap, pageStack, panelClass, thClass, tdClass } from "../../components/ui/common";

const rupees = (paise) => `₹${((paise || 0) / 100).toLocaleString("en-IN")}`;
const date = (time) => new Date(time).toLocaleDateString("en-IN");

async function send(path, method, body) {
  const { csrfToken } = await api("/auth/me");
  return api(path, { method, body, csrf: csrfToken });
}

// Loads data and runs changes, showing any error message
function useData(load) {
  const [data, setData] = useState(null);
  const [message, setMessage] = useState("");
  const reload = useCallback(() => load().then(setData).catch((e) => setMessage(e.message)), [load]);
  useEffect(() => { reload(); }, [reload]);
  const run = async (action, done) => {
    try {
      await action();
      setMessage(done);
      await reload();
    } catch (e) {
      setMessage(e.message);
    }
  };
  return { data, message, run };
}

function Page({ title, message, data, children, bare = false }) {
  return (
    <div className={pageStack}>
      {!bare && <PageHeader title={title} subtitle="Live data from the server." />}
      {message && <p role="status" className="text-sm text-slate-700">{message}</p>}
      {data ? children : <p className="text-sm text-slate-400">Loading…</p>}
    </div>
  );
}

const Table = ({ head, rows, empty = "No records yet." }) => (
  <section className={`${panelClass} p-3`}>
    {rows.length ? (
      <TableWrap minWidth={600} headings={head.map((h) => <th key={h} className={thClass}>{h}</th>)}>
        {rows.map(([key, ...cells]) => <tr key={key}>{cells.map((cell, i) => <td key={i} className={tdClass}>{cell}</td>)}</tr>)}
      </TableWrap>
    ) : <p className="text-sm text-slate-400">{empty}</p>}
  </section>
);

const Cards = ({ items }) => (
  <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
    {items.map(([label, value]) => (
      <section key={label} className={`${panelClass} p-4`}>
        <p className="text-xs text-slate-500">{label}</p>
        <p className="mt-1 text-2xl font-bold text-slate-800">{value}</p>
      </section>
    ))}
  </div>
);

const loadOverview = async () => ({ overview: await api("/admin/overview"), revenue: await api("/admin/revenue?limit=50") });

// Dashboard, Revenue and Platform Reports share the same figures
function Figures({ title }) {
  const { data, message } = useData(loadOverview);
  const o = data?.overview;
  return (
    <Page title={title} message={message} data={data}>
      {data && <>
        <Cards items={[["Shops", o.shops], ["Active shops", o.activeShops], ["Owners", o.owners], ["Open tickets", o.openTickets], ["Subscription revenue", rupees(o.revenuePaise)]]} />
        <Table head={["Plan", "Status", "Shops"]} rows={o.subscriptionsByPlan.map((r) => [r.plan + r.status, r.plan, r.status, r.count])} empty="No active subscriptions." />
        <Table head={["Month", "Revenue"]} rows={data.revenue.months.map((m) => [m.month, m.month, rupees(m.paise)])} empty="No online payments yet. Razorpay is not connected." />
      </>}
    </Page>
  );
}

const loadActivity = () => api("/admin/activity?limit=50");
function Activity() {
  const { data, message } = useData(loadActivity);
  return (
    <Page title="Activity Monitoring" message={message} data={data}>
      {data && <Table head={["Date", "Shop", "User", "Action"]} rows={data.map((r) => [r.id, new Date(r.createdAt).toLocaleString("en-IN"), r.shopName, r.userName, r.action])} />}
    </Page>
  );
}

const loadSubscriptions = async () => ({
  list: await api("/admin/subscriptions?limit=50"),
  plans: await api("/admin/plans"),
  shops: await api("/admin/shops?limit=50"),
});
function Subscriptions() {
  const { data, message, run } = useData(loadSubscriptions);
  const [form, setForm] = useState({ shopId: "", planId: "", status: "active", days: 30 });
  const set = (key) => (e) => setForm({ ...form, [key]: e.target.value });
  const select = (key, options) => (
    <select aria-label={key} className={`${formInput} w-44`} value={form[key]} onChange={set(key)}>
      {options.map(([value, text]) => <option key={value} value={value}>{text}</option>)}
    </select>
  );
  const savePlan = (plan) => (e) => {
    e.preventDefault();
    const values = Object.fromEntries(new FormData(e.currentTarget));
    run(() => send(`/admin/plans/${plan.id}`, "PATCH", {
      pricePaise: Math.round(Number(values.price) * 100), staffLimit: Number(values.staffLimit), branchLimit: Number(values.branchLimit),
    }), `${plan.name} saved.`);
  };
  return (
    <Page title="Subscriptions" message={message} data={data}>
      {data && <>
        <section className={`${panelClass} flex flex-wrap items-center gap-2 p-3`}>
          {select("shopId", [["", "Choose shop"], ...data.shops.map((r) => [r.shop.id, r.shop.name])])}
          {select("planId", [["", "Choose plan"], ...data.plans.map((p) => [p.id, p.name])])}
          {select("status", [["active", "Active"], ["trial", "Trial"]])}
          <input aria-label="Days" type="number" min="1" max="730" className={`${formInput} w-24`} value={form.days} onChange={set("days")} />
          <button type="button" className={btnPrimary} disabled={!form.shopId || !form.planId}
            onClick={() => run(() => send(`/admin/shops/${form.shopId}/subscription`, "POST", { planId: form.planId, status: form.status, days: Number(form.days) }), "Subscription assigned.")}>
            Assign
          </button>
        </section>
        <Table head={["Shop", "Plan", "Status", "Ends", ""]} rows={data.list.map(({ subscription: s, shopName, planName }) => [
          s.id, shopName, planName, s.status !== "cancelled" && s.endsAt < Date.now() ? "expired" : s.status, date(s.endsAt),
          s.status !== "cancelled" && <button type="button" className={btnDanger} onClick={() => window.confirm(`Cancel ${shopName}'s subscription?`) && run(() => send(`/admin/shops/${s.shopId}/subscription`, "DELETE"), "Cancelled.")}>Cancel</button>,
        ])} />
        <div className="grid gap-3 lg:grid-cols-2">
          {data.plans.map((plan) => (
            <form key={plan.id} onSubmit={savePlan(plan)} className={`${panelClass} flex flex-wrap items-end gap-2 p-3 text-xs text-slate-600`}>
              <strong className="w-full text-sm text-slate-800">{plan.name}</strong>
              {[["price", "Price ₹", plan.pricePaise / 100], ["staffLimit", "Staff", plan.staffLimit], ["branchLimit", "Branches (0 = no limit)", plan.branchLimit]].map(([name, label, value]) => (
                <label key={name}>{label}<input name={name} type="number" min="0" defaultValue={value} className={`${formInput} w-28`} /></label>
              ))}
              <button type="submit" className={btnSecondary}>Save</button>
            </form>
          ))}
        </div>
      </>}
    </Page>
  );
}

const loadSettings = () => api("/admin/settings");
function Settings() {
  const { data, message, run } = useData(loadSettings);
  return (
    <Page title="Platform Settings" message={message} data={data}>
      {data && (
        <form className={`${panelClass} flex items-end gap-2 p-3 text-sm text-slate-600`} onSubmit={(e) => {
          e.preventDefault();
          const trialDays = Number(new FormData(e.currentTarget).get("trialDays"));
          run(() => send("/admin/settings", "PUT", { trialDays }), "Saved.");
        }}>
          <label>Free trial days<input name="trialDays" type="number" min="1" max="90" defaultValue={data.trialDays} className={`${formInput} w-28`} /></label>
          <button type="submit" className={btnPrimary}>Save</button>
        </form>
      )}
    </Page>
  );
}

// `base` is /admin for the Super Admin and /support for a shop owner
function Tickets({ base }) {
  const admin = base === "/admin";
  const load = useCallback(() => api(`${base}/tickets?limit=50`), [base]);
  const { data, message, run } = useData(load);
  const [open, setOpen] = useState(null);
  const [text, setText] = useState("");
  const [subject, setSubject] = useState("");

  const show = (id) => run(async () => setOpen(await api(`${base}/tickets/${id}`)), "");
  const reply = () => run(async () => {
    setOpen({ ...(await send(`${base}/tickets/${open.id}/messages`, "POST", { message: text })), shopName: open.shopName });
    setText("");
  }, "Reply sent.");

  return (
    <Page title="Support" message={message} data={data} bare={!admin}>
      {!admin && (
        <form className={`${panelClass} grid gap-2 p-3`} onSubmit={(e) => {
          e.preventDefault();
          const body = String(new FormData(e.currentTarget).get("message"));
          const target = e.currentTarget;
          run(async () => { await send("/support/tickets", "POST", { subject, message: body }); setSubject(""); target.reset(); }, "Ticket sent.");
        }}>
          <input aria-label="Subject" placeholder="Subject" required minLength={3} value={subject} onChange={(e) => setSubject(e.target.value)} className={formInput} />
          <textarea name="message" aria-label="Problem" placeholder="Describe the problem" required minLength={2} rows={3} className={`${formInput} h-auto py-2`} />
          <button type="submit" className={`${btnPrimary} justify-self-start`}>Raise ticket</button>
        </form>
      )}
      {data && <Table head={[admin ? "Shop" : "Date", "Subject", "Status", ""]} rows={data.map((row) => {
        const t = row.ticket ?? row;
        return [t.id, admin ? row.shopName : date(t.createdAt), t.subject, t.status, <button type="button" className={btnSecondary} onClick={() => show(t.id)}>Open</button>];
      })} empty="No tickets." />}
      {open && (
        <section className={`${panelClass} space-y-2 p-3 text-sm`}>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <strong>{open.subject}</strong>
            {admin && (
              <select aria-label="Status" className={`${formInput} w-40`} value={open.status}
                onChange={(e) => run(async () => setOpen({ ...(await send(`/admin/tickets/${open.id}`, "PATCH", { status: e.target.value })), shopName: open.shopName }), "Status saved.")}>
                {["open", "in_progress", "resolved"].map((s) => <option key={s} value={s}>{s.replace("_", " ")}</option>)}
              </select>
            )}
          </div>
          {open.messages.map((m, i) => (
            <p key={i} className={`rounded-lg p-2 ${m.mine ? "bg-blue-50" : "bg-slate-100"}`}>{m.body}</p>
          ))}
          <textarea aria-label="Reply" rows={2} value={text} onChange={(e) => setText(e.target.value)} className={`${formInput} h-auto py-2`} />
          <button type="button" className={btnPrimary} disabled={text.trim().length < 2} onClick={reply}>Send reply</button>
        </section>
      )}
    </Page>
  );
}

const PAGES = {
  dashboard: () => <Figures title="Platform Dashboard" />,
  revenue: () => <Figures title="Platform Revenue" />,
  reports: () => <Figures title="Platform Reports" />,
  subscriptions: Subscriptions,
  activity: Activity,
  settings: Settings,
  support: () => <Tickets base="/admin" />,
  help: () => <Tickets base="/support" />,
};

export default function ServerAdmin({ page }) {
  const Current = PAGES[page];
  return <Current key={page} />;
}