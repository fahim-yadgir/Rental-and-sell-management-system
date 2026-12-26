import AlertsPanel from "../../components/ui/AlertsPanel";
import { useNavigate } from "react-router-dom";
import { CalendarDays, Clock, Package, Plus, ShoppingCart } from "lucide-react";
import { PageHeader, PanelHeading, SummaryCard, SummaryGrid, TableWrap, pageStack, panelClass, rowClass, tdClass } from "../../components/ui/common";
import { btnPrimary, btnSecondary } from "../../components/ui/classes";
import { useStored } from "../../data/store";
import { initialProducts, initialRentals, initialSales } from "../../data/sampleData";

// Today's work only. No profit, expense or supplier figures.
export default function StaffDashboard() {
  const navigate = useNavigate();
  const [products] = useStored("products", initialProducts, "rent-sell-products-v1");
  const [sales] = useStored("sales", initialSales);
  const [rentals] = useStored("rentals", initialRentals);

  const today = new Date().toLocaleDateString("en-CA");
  const todaySales = sales.filter((s) => s.date === today && s.status !== "cancelled");
  const todayRentals = rentals.filter((r) => r.date === today && !r.cancelled);
  const due = rentals
    .filter((r) => !r.returned && !r.cancelled && r.returnDate <= today)
    .sort((a, b) => a.returnDate.localeCompare(b.returnDate));
  const lowStock = products.filter((p) => p.quantity <= p.minStock);

  return (
    <div className={pageStack}>
      <PageHeader title="Staff Dashboard" subtitle="Your work for today.">
        <button className={btnSecondary} onClick={() => navigate("/rentals")}>
          <CalendarDays size={16} />
          Rentals
        </button>
        <button className={btnPrimary} onClick={() => navigate("/sales")}>
          <Plus size={16} />
          Sales
        </button>
      </PageHeader>

      <AlertsPanel />

      <SummaryGrid>
        <SummaryCard icon={ShoppingCart} tone="blue" label="Today's Sales" value={todaySales.length} />
        <SummaryCard icon={CalendarDays} tone="green" label="Today's Rentals" value={todayRentals.length} />
        <SummaryCard icon={Clock} tone="red" label="Returns Due" value={due.length} />
        <SummaryCard icon={Package} tone="amber" label="Low Stock" value={lowStock.length} />
      </SummaryGrid>

      <section className={panelClass}>
        <PanelHeading title="Returns Due" subtitle="Due today or overdue." />
        <TableWrap minWidth={520} headings={["Rental", "Customer", "Return Date", "Status"]}>
          {due.map((r) => (
            <tr key={r.id} className={rowClass}>
              <td className={tdClass}>{r.id}</td>
              <td className={tdClass}>{r.customer}</td>
              <td className={tdClass}>{r.returnDate}</td>
              <td className={tdClass}>{r.returnDate < today ? "Overdue" : "Due today"}</td>
            </tr>
          ))}
        </TableWrap>
        {due.length === 0 && <p className="py-8 text-center text-xs text-slate-400">No returns due.</p>}
      </section>
    </div>
  );
}