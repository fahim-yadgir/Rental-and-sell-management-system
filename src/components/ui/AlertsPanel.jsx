import { Link } from "react-router-dom";
import { Bell } from "lucide-react";
import { useStored } from "../../data/store";
import { useAlerts } from "../../data/shop";
import { useCan } from "../../data/useCan";
import { initialSubscriptions } from "../../data/plans";
import { planHasExtras } from "../../utils/permissions";

export function AlertList({ items, to, title = "Alerts" }) {
  return (
    <section className="rounded-xl border border-slate-200 bg-white p-4">
      <div className="mb-2 flex items-center gap-2">
        <Bell size={16} className="text-amber-600" />
        <h2 className="mr-auto text-sm font-bold text-slate-800">{title} ({items.length})</h2>
        {to && <Link to={to} className="text-xs font-semibold text-blue-600">View all</Link>}
      </div>
      {items.length === 0 && <p className="text-sm text-slate-400">No alerts right now.</p>}
      {items.slice(0, 5).map((item) => (
        <p key={item.id} className="border-t border-slate-100 py-2 text-sm text-slate-600">
          <strong className="text-slate-800">{item.title}:</strong> {item.message}
        </p>
      ))}
    </section>
  );
}

// Owner and staff alerts (Plus and higher)
export default function AlertsPanel() {
  const [alerts] = useAlerts();
  const can = useCan();
  useStored("subscriptions", initialSubscriptions);

  if (!planHasExtras() || !can("notifications")) return null;

  const order = { High: 0, Medium: 1, Low: 2 };
  return <AlertList to="/alerts" items={[...alerts].sort((a, b) => order[a.priority] - order[b.priority])} />;
}

// Platform alerts for the super admin
export function AdminAlerts() {
  const [subscriptions] = useStored("subscriptions", initialSubscriptions);
  const [tickets] = useStored("supportTickets", []);
  const today = new Date().toLocaleDateString("en-CA");
  const soon = new Date(Date.now() + 7 * 86400000).toLocaleDateString("en-CA");

  const items = [
    ...subscriptions
      .filter((s) => s.status === "Requested")
      .map((s) => ({ id: `r-${s.id}`, title: "Plan request", message: `${s.shop} asked for ${s.plan}.` })),
    ...subscriptions
      .filter((s) => ["Active", "Trial"].includes(s.status) && s.expiryDate >= today && s.expiryDate <= soon)
      .map((s) => ({ id: `e-${s.id}`, title: "Expiring soon", message: `${s.shop}'s ${s.plan} ends on ${s.expiryDate}.` })),
    ...tickets
      .filter((t) => t.status === "Open")
      .map((t) => ({ id: t.id, title: "Open ticket", message: `${t.shop}: ${t.subject}` })),
  ];

  return <AlertList title="Platform alerts" to="/subscriptions" items={items} />;
}