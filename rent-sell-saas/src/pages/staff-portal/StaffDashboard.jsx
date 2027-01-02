import { useCan } from "../../data/useCan";
import AlertsPanel from "../../components/ui/AlertsPanel";
import { useNavigate } from "react-router-dom";
import { CalendarDays, Clock, Package, Plus, ShoppingCart } from "lucide-react";
import { PageHeader, PanelHeading, SummaryCard, SummaryGrid, TableWrap, pageStack, panelClass, rowClass, tdClass } from "../../components/ui/common";
import { btnPrimary, btnSecondary } from "../../components/ui/classes";
import { useEffect, useState } from "react";
import { loadBranches } from "../../data/serverBranch";
import { useStored } from "../../data/store";
import { useServerSales } from "../../data/serverSales";
import { useServerRentals } from "../../data/serverRentals";
import { initialProducts, initialRentals, initialSales } from "../../data/sampleData";

// Today's work only. No profit, expense or supplier figures.
export default function StaffDashboard() {
  const navigate = useNavigate();
  const can = useCan();
  const [localProducts] = useStored("products", initialProducts, "rent-sell-products-v1");
  const [localSales] = useStored("sales", initialSales);
  const [localRentals] = useStored("rentals", initialRentals);
  const [loadError, setLoadError] = useState("");
  const shop = useServerSales(setLoadError);
  const hire = useServerRentals(setLoadError, { all: true });
  // Figures follow the branch chosen in the switcher
  const [branchId, setBranchId] = useState("");
  useEffect(() => {
    if (shop.active) loadBranches().then((b) => setBranchId(b.branchId)).catch((e) => setLoadError(e.message));
  }, [shop.active]);
  const inBranch = (records) => records.filter((r) => r.branchId === branchId);
  const products = shop.active ? shop.products : localProducts;
  const sales = shop.active ? inBranch(shop.sales) : localSales;
  const rentals = shop.active ? inBranch(hire.rentals) : localRentals;

  const today = new Date().toLocaleDateString("en-CA");
  const todaySales = sales.filter((s) => s.date === today && s.status !== "cancelled");
  const todayRentals = rentals.filter((r) => r.date === today && !r.cancelled);
  const due = rentals
    .filter((r) => !r.returned && !r.cancelled && r.returnDate <= today)
    .sort((a, b) => a.returnDate.localeCompare(b.returnDate));
  const lowStock = products.filter((p) => p.quantity <= p.minStock);

  return (
    <div className={pageStack}>
      <PageHeader bare>
        {can("rentals") && (
        <button className={btnSecondary} onClick={() => navigate("/rentals")}>
          <CalendarDays size={16} />
          Rentals
        </button>
        )}
        {can("sales") && (
        <button className={btnPrimary} onClick={() => navigate("/sales")}>
          <Plus size={16} />
          Sales
        </button>
        )}
      </PageHeader>

      {loadError && <p role="alert" className="text-sm text-red-600">{loadError}</p>}

      <AlertsPanel />

      <SummaryGrid compact>
        {can("sales") && <SummaryCard icon={ShoppingCart} tone="blue" label="Today's Sales" value={todaySales.length} />}
        {can("rentals") && <SummaryCard icon={CalendarDays} tone="green" label="Today's Rentals" value={todayRentals.length} />}
        {can("rentals") && <SummaryCard icon={Clock} tone="red" label="Returns Due" value={due.length} />}
        {can("products") && <SummaryCard icon={Package} tone="amber" label="Low Stock" value={shop.mayViewProducts === false ? "—" : lowStock.length} />}
      </SummaryGrid>

      {can("rentals") && (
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
      )}
    </div>
  );
}