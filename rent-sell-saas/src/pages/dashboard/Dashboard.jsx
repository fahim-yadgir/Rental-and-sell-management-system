import AlertsPanel from "../../components/ui/AlertsPanel";
import { useState } from "react";
import {
  Package,
  ShoppingCart,
  CalendarDays,
  AlertTriangle,
  Wallet,
  Clock,
  IndianRupee,
  Boxes,
  ChevronRight,
  Users,
} from "lucide-react";

import { useNavigate } from "react-router-dom";
import { useStored } from "../../data/store";
import { useServerProducts } from "../../data/serverProducts";
import { useServerDashboard } from "../../data/serverDashboard";
import { initialProducts, initialCustomers, initialSales, initialRentals, initialPayments } from "../../data/sampleData";
import { rentedUnits } from "../../data/shop";
import PaymentMethodFilter from "../../components/ui/PaymentMethodFilter";

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const sum = (list, value) => list.reduce((total, item) => total + Number(value(item) || 0), 0);
const rupees = (n) => `₹${Math.round(n).toLocaleString("en-IN")}`;
const shortDate = (d) =>
  new Date(`${d}T00:00:00`).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" });
const payStatus = (paid, total) => (paid >= total ? "Paid" : paid > 0 ? "Partial" : "Pending");

const PERIODS = [
  { value: "today", label: "Today" },
  { value: "week", label: "This week" },
  { value: "month", label: "This month" },
  { value: "year", label: "This year" },
  { value: "custom", label: "Custom" },
];

function periodRange(period, custom) {
  const now = new Date();
  const iso = (date) => date.toLocaleDateString("en-CA");
  const y = now.getFullYear();
  const m = now.getMonth();
  const d = now.getDate();

  if (period === "custom") return custom;
  const from = {
    today: new Date(y, m, d),
    week: new Date(y, m, d - ((now.getDay() + 6) % 7)), // Monday
    month: new Date(y, m, 1),
    year: new Date(y, 0, 1),
  }[period];
  return { from: iso(from), to: iso(now) };
}

// Server figures (in paise) in the shape the cards and tables expect
function fromServer(data, products, year, today) {
  const money = (paise) => paise / 100;
  const revenueData = MONTHS.map((month, i) => {
    const of = (type) => money(data.months.find((m) => Number(m.month) === i + 1 && m.type === type)?.paise ?? 0);
    return { month, sales: of("Sale"), rentals: of("Rental") };
  });
  const total = (direction, methods) => money(sum(
    data.payments.filter((p) => p.direction === direction && methods(p.method)), (p) => p.paise));
  const cash = (m) => m === "cash";
  const other = (m) => m === "cheque" || m === "other";
  const online = (m) => !cash(m) && !other(m);
  const out = Object.fromEntries(data.out.map((row) => [row.productId, row.units]));
  return {
    revenueData,
    year,
    totalCustomers: data.customers,
    activeRentals: data.active,
    overdueCount: data.overdue,
    periodSales: rupees(money(data.period.sales)),
    periodRevenue: rupees(money(data.period.revenue)),
    yearRevenue: rupees(sum(revenueData, (m) => m.sales + m.rentals)),
    pendingAmount: rupees(money(data.pending.paise)),
    pendingCount: data.pending.n,
    cashReceived: rupees(total("in", cash)),
    onlineReceived: rupees(total("in", online)),
    otherReceived: total("in", other),
    cashRefunded: total("out", cash),
    onlineRefunded: total("out", online),
    availableUnits: sum(products, (p) => Math.max(0, p.quantity - (out[p.id] ?? 0))),
    transactions: data.transactions.map((t) => ({
      id: t.id, customer: t.customer ?? "Walk-in", type: t.type, date: shortDate(t.date),
      amount: rupees(money(t.paise)), status: payStatus(t.paid, t.paise),
    })),
    upcomingReturns: data.returns.map((r) => {
      const days = Math.round((new Date(r.date) - new Date(today)) / 86400000);
      return {
        id: r.id, customer: r.customer ?? "Customer", product: r.product, date: shortDate(r.date),
        time: days === 0 ? "Today" : days === 1 ? "Tomorrow" : `In ${days} days`,
      };
    }),
  };
}

function useDashboardData({ from, to }, methodFilter) {
  const [localProducts] = useStored("products", initialProducts, "rent-sell-products-v1");
  const [localCustomers] = useStored("customers", initialCustomers);
  const [localSales] = useStored("sales", initialSales);
  const [localPayments] = useStored("payments", initialPayments);
  const [localRentals] = useStored("rentals", initialRentals);
  // Signed-in owners see their backend records, never a mix with browser data
  const [loadError, setLoadError] = useState("");
  const shop = useServerProducts(setLoadError);
  const server = useServerDashboard(shop.active, { from, to }, methodFilter, setLoadError);
  const products = shop.active ? shop.products : localProducts;
  const customers = shop.active ? [] : localCustomers;
  const allSales = shop.active ? [] : localSales;
  const rentals = shop.active ? [] : localRentals;
  const payments = shop.active ? [] : localPayments;

  const today = new Date().toLocaleDateString("en-CA");
  const year = today.slice(0, 4);
  const sales = allSales.filter((s) => s.status !== "cancelled");
  const open = rentals.filter((r) => !r.returned);
  const billed = rentals.filter((r) => !r.cancelled);
  const overdue = open.filter((r) => r.returnDate < today);
  const active = open.filter((r) => r.startDate <= today && r.returnDate >= today);

  // Revenue is the invoice value. Refundable rental deposits are not revenue.
  const rentalValue = (r) => r.total - (r.deposit || 0);
  const revenueData = MONTHS.map((month, i) => {
    const key = `${year}-${String(i + 1).padStart(2, "0")}`;
    return {
      month,
      sales: sum(sales.filter((s) => s.date.startsWith(key)), (s) => s.total),
      rentals: sum(billed.filter((r) => r.date.startsWith(key)), rentalValue),
    };
  });
  const inRange = (r) => (!from || r.date >= from) && (!to || r.date <= to);
  const periodSales = sum(sales.filter(inRange), (s) => s.total);
  const periodRentals = sum(billed.filter(inRange), rentalValue);

  const balances = [...sales, ...billed].map((x) => x.total - x.paid).filter((b) => b > 0.005);

  const transactions = [
    ...sales.map((s) => ({ ...s, type: "Sale", value: s.total })),
    ...billed.map((r) => ({ ...r, type: "Rental", value: r.total })),
  ]
    .filter(inRange)
    .sort((a, b) => b.date.localeCompare(a.date))
    .slice(0, 5)
    .map((t) => ({
      id: t.id,
      customer: t.customer,
      type: t.type,
      date: shortDate(t.date),
      amount: rupees(t.value),
      status: payStatus(t.paid, t.value),
    }));

  const upcomingReturns = [...active]
    .sort((a, b) => a.returnDate.localeCompare(b.returnDate))
    .slice(0, 5)
    .map((r) => {
      const days = Math.round((new Date(r.returnDate) - new Date(today)) / 86400000);
      return {
        id: r.id,
        customer: r.customer,
        product: r.items.map((item) => item.name).join(", "),
        date: shortDate(r.returnDate),
        time: days === 0 ? "Today" : days === 1 ? "Tomorrow" : `In ${days} days`,
      };
    });

  // Money moved in the selected period. Cheques and "Other" are kept apart.
  const completed = payments.filter((p) => p.status === "Completed" && inRange(p));
  const byMethod = (p) => methodFilter === "all" || p.method === methodFilter;
  const received = completed.filter((p) => p.type === "Customer Payment" && byMethod(p));
  const isCash = (p) => p.method === "Cash";
  const isOther = (p) => p.method === "Cheque" || p.method === "Other";
  const amountOf = (list) => sum(list, (p) => p.amount);
  const refunds = completed.filter((p) => p.type === "Refund" && byMethod(p));

  const figures = {
    loadError,
    cashReceived: rupees(amountOf(received.filter((p) => isCash(p) && (methodFilter === "all" || methodFilter === "Cash")))),
    onlineReceived: rupees(amountOf(received.filter((p) => !isCash(p) && !isOther(p)))),
    otherReceived: amountOf(received.filter(isOther)),
    cashRefunded: amountOf(refunds.filter((p) => isCash(p) && (methodFilter === "all" || methodFilter === "Cash"))),
    onlineRefunded: amountOf(refunds.filter((p) => !isCash(p) && !isOther(p))),
    todayLabel: new Date().toLocaleDateString("en-IN", { day: "numeric", month: "long", year: "numeric" }),
    year,
    totalProducts: products.length,
    totalCustomers: customers.length,
    periodSales: rupees(periodSales),
    activeRentals: active.length,
    periodRevenue: rupees(periodSales + periodRentals),
    yearRevenue: rupees(sum(revenueData, (m) => m.sales + m.rentals)),
    pendingAmount: rupees(sum(balances, (b) => b)),
    pendingCount: balances.length,
    availableUnits: sum(products, (p) =>
      Math.max(0, p.quantity - rentedUnits(rentals, p.id, today, today, today))
    ),
    lowStockProducts: products
      .filter((p) => p.quantity <= p.minStock)
      .map((p) => ({ name: p.name, sku: p.code, stock: p.quantity, minimum: p.minStock })),
    revenueData,
    transactions,
    upcomingReturns,
    overdueCount: overdue.length,
  };
  return shop.active && server ? { ...figures, ...fromServer(server, products, year, today) } : figures;
}

/* ---------- Tailwind class constants ---------- */

const panelClass =
  "min-w-0 rounded-[9px] border border-slate-200 bg-white p-3.5 min-[551px]:p-5";

const panelLinkClass =
  "mt-[17px] flex cursor-pointer items-center gap-[5px] border-0 bg-transparent p-0 text-[11px] font-bold text-blue-600";

const statIconColors = {
  blue: "bg-blue-50 text-blue-600",
  purple: "bg-purple-50 text-purple-600",
  green: "bg-green-50 text-green-600",
  orange: "bg-orange-50 text-orange-600",
  red: "bg-red-50 text-red-600",
};

const typeStyles = {
  sale: "bg-blue-50 text-blue-600",
  rental: "bg-green-50 text-green-600",
};

const statusStyles = {
  paid: "bg-green-50 text-green-600",
  pending: "bg-red-50 text-red-600",
  partial: "bg-amber-50 text-amber-700",
};

// No text colour here on purpose: each cell sets its own.
const cellClass =
  "border-b border-slate-100 px-3 py-[13px] text-[11px] whitespace-nowrap";

const badgeClass =
  "inline-flex items-center rounded-[5px] px-[9px] py-[5px] text-[10px] font-semibold";

function formatCurrency(value) {
  return `₹${value.toLocaleString("en-IN")}`;
}

function PanelHeading({ title, subtitle, children }) {
  return (
    <div className="mb-[22px] flex items-center justify-between gap-3">
      <div>
        <h3 className="text-sm font-bold text-slate-800">{title}</h3>
        <p className="mt-[5px] text-[11px] text-slate-400">{subtitle}</p>
      </div>

      {children}
    </div>
  );
}

function RevenueChart({ revenueData }) {
  const maximum = Math.max(
    1,
    ...revenueData.map((item) => item.sales + item.rentals)
  );

  return (
    <div className="w-full min-w-0">
      <div className="mb-[15px] flex justify-end gap-[17px]">
        <span className="flex items-center gap-1.5 text-[10px] text-slate-500">
          <i className="size-2 rounded-[2px] bg-blue-600" />
          Sales Revenue
        </span>
        <span className="flex items-center gap-1.5 text-[10px] text-slate-500">
          <i className="size-2 rounded-[2px] bg-blue-300" />
          Rental Revenue
        </span>
      </div>

      <div className="flex h-[190px] items-stretch justify-between gap-[3px] border-b border-slate-200 pt-2.5 min-[551px]:gap-2">
        {revenueData.map((item) => (
          <div
            className="flex min-w-0 flex-1 flex-col items-center justify-end gap-[9px]"
            key={item.month}
          >
            <div className="flex h-[155px] w-full items-end justify-center gap-[3px]">
              <div
                className="min-h-[3px] w-[35%] max-w-[19px] rounded-t-[3px] bg-blue-600 transition-[height] duration-300"
                style={{
                  height: `${(item.sales / maximum) * 100}%`,
                }}
                title={`Sales: ${formatCurrency(item.sales)}`}
              />

              <div
                className="min-h-[3px] w-[35%] max-w-[19px] rounded-t-[3px] bg-blue-300 transition-[height] duration-300"
                style={{
                  height: `${(item.rentals / maximum) * 100}%`,
                }}
                title={`Rentals: ${formatCurrency(item.rentals)}`}
              />
            </div>

            <span className="pb-2 text-[8px] text-slate-400 min-[551px]:text-[9px]">
              {item.month}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}

export default function Dashboard() {
  const navigate = useNavigate();
  const [period, setPeriod] = useState("today");
  const [custom, setCustom] = useState(() => periodRange("month"));
  const [paymentMethod, setPaymentMethod] = useState("all");
  const data = useDashboardData(periodRange(period, custom), paymentMethod);
  const periodLabel = PERIODS.find((p) => p.value === period).label;
  const { lowStockProducts, transactions, upcomingReturns } = data;

  const statistics = [
    { title: "Total Products", value: data.totalProducts, description: "In your inventory", icon: Package, color: "blue" },
    { title: "Total Customers", value: data.totalCustomers, description: "Registered customers", icon: Users, color: "purple" },
    { title: "Sales", value: data.periodSales, description: periodLabel, icon: ShoppingCart, color: "green" },
    { title: "Active Rentals", value: data.activeRentals, description: "Out now and not overdue", icon: CalendarDays, color: "orange" },
  ];

  return (
    <div className="flex min-w-0 flex-col gap-4 text-slate-800 min-[551px]:gap-[22px]">
      {data.loadError && <p role="alert" className="text-sm text-red-600">{data.loadError}</p>}
      <AlertsPanel />

      {/* PAGE HEADING */}

      <div className="flex items-center justify-between gap-3">
        <div>
          <h2 className="text-2xl font-bold text-slate-800">
            Business Overview
          </h2>
          <p className="mt-1 text-[13px] text-slate-500">
            Here's what's happening with your business today.
          </p>
        </div>

        <div className="flex flex-wrap items-center justify-end gap-2 text-xs text-slate-600">
          <PaymentMethodFilter value={paymentMethod} onChange={setPaymentMethod} />
          <CalendarDays size={16} />
          <select
            aria-label="Period"
            value={period}
            onChange={(e) => setPeriod(e.target.value)}
            className="h-9 rounded-[7px] border border-slate-200 bg-white px-2"
          >
            {PERIODS.map((p) => (
              <option key={p.value} value={p.value}>
                {p.label}
              </option>
            ))}
          </select>
          {period === "custom" &&
            ["from", "to"].map((key) => (
              <input
                key={key}
                type="date"
                aria-label={`${key} date`}
                value={custom[key]}
                onChange={(e) => setCustom((c) => ({ ...c, [key]: e.target.value }))}
                className="h-9 rounded-[7px] border border-slate-200 bg-white px-2"
              />
            ))}
        </div>
      </div>

      {/* STATISTICS */}

      <div className="grid grid-cols-1 gap-4 min-[551px]:grid-cols-2 min-[1201px]:grid-cols-4">
        {statistics.map((item) => {
          const Icon = item.icon;

          return (
            <div
              className="min-w-0 rounded-[9px] border border-slate-200 bg-white p-4 transition duration-200 hover:-translate-y-0.5 hover:shadow-[0_5px_18px_rgba(15,23,42,0.05)] min-[551px]:p-5"
              key={item.title}
            >
              <div className="mb-[17px] flex items-center justify-between">
                <div
                  className={`grid size-10 place-items-center rounded-lg ${
                    statIconColors[item.color] || statIconColors.blue
                  }`}
                >
                  <Icon size={21} />
                </div>
              </div>

              <h3 className="text-[25px] font-[750] tracking-[-0.7px] text-slate-900">
                {item.value}
              </h3>
              <p className="mt-[5px] text-xs font-semibold text-slate-600">
                {item.title}
              </p>

              <span className="mt-2 block text-[10px] text-slate-400">
                {item.description}
              </span>
            </div>
          );
        })}
      </div>

      {/* SECONDARY STATISTICS */}

      <div className="grid grid-cols-1 gap-4 min-[801px]:grid-cols-3">

        <div className="flex items-center gap-3.5 rounded-[9px] border border-slate-200 bg-white p-[18px]">
          <div className="grid size-[43px] min-w-[43px] place-items-center rounded-lg bg-blue-50 text-blue-600">
            <IndianRupee size={20} />
          </div>

          <div className="min-w-0">
            <span className="block text-[11px] text-slate-500">Revenue</span>
            <h3 className="my-[5px] text-xl font-[750] text-slate-900">{data.periodRevenue}</h3>
            <small className="text-[10px] text-slate-400">Sales and rentals: {periodLabel}</small>
          </div>
        </div>

        <div className="flex items-center gap-3.5 rounded-[9px] border border-slate-200 bg-white p-[18px]">
          <div className="grid size-[43px] min-w-[43px] place-items-center rounded-lg bg-blue-50 text-blue-600">
            <Wallet size={20} />
          </div>

          <div className="min-w-0">
            <span className="block text-[11px] text-slate-500">Pending Payments</span>
            <h3 className="my-[5px] text-xl font-[750] text-slate-900">{data.pendingAmount}</h3>
            <small className="flex items-center gap-1 text-[10px] text-slate-400">
              {data.pendingCount} outstanding invoices
            </small>
          </div>
        </div>

        <div className="flex items-center gap-3.5 rounded-[9px] border border-slate-200 bg-white p-[18px]">
          <div className="grid size-[43px] min-w-[43px] place-items-center rounded-lg bg-blue-50 text-blue-600">
            <Boxes size={20} />
          </div>

          <div className="min-w-0">
            <span className="block text-[11px] text-slate-500">Available Stock</span>
            <h3 className="my-[5px] text-xl font-[750] text-slate-900">{data.availableUnits.toLocaleString("en-IN")} Units</h3>
            <small className="flex items-center gap-1 text-[10px] text-slate-400">
              Across all products
            </small>
          </div>
        </div>

      </div>

      {/* CASH AND ONLINE */}

      <div className="grid grid-cols-1 gap-4 min-[551px]:grid-cols-2">
        {[
          { label: "Cash Received", value: data.cashReceived, refunded: data.cashRefunded, note: "Cash payments" },
          { label: "Online Received", value: data.onlineReceived, refunded: data.onlineRefunded, note: "Online, UPI, bank and card" },
        ].map((item) => (
          <div key={item.label} className="rounded-[9px] border border-slate-200 bg-white p-[18px]">
            <span className="block text-[11px] text-slate-500">{item.label}</span>
            <h3 className="my-[5px] text-xl font-[750] text-slate-900">{item.value}</h3>
            <small className="text-[10px] text-slate-400">
              {item.note}: {periodLabel} · {paymentMethod === "all" ? "All methods" : paymentMethod}
              {item.refunded > 0 && `. Refunded: ₹${item.refunded.toLocaleString("en-IN")}`}
            </small>
          </div>
        ))}
        {data.otherReceived > 0 && (
          <p className="text-[11px] text-slate-500 min-[551px]:col-span-2">
            Also received by cheque or other: ₹{data.otherReceived.toLocaleString("en-IN")}
          </p>
        )}
      </div>

      {/* REVENUE AND INVENTORY */}

      <div className="grid grid-cols-1 gap-4 min-[1201px]:grid-cols-[minmax(0,1.7fr)_minmax(280px,1fr)]">

        <section className={panelClass}>
          <PanelHeading
            title="Revenue Overview"
            subtitle="Sales and rental revenue throughout the year"
          >
            <span className="rounded-[5px] border border-slate-200 px-3 py-[7px] text-[11px] text-slate-500">
              {data.year}
            </span>
          </PanelHeading>

          <div className="mb-[22px] flex items-center justify-between">
            <div>
              <span className="text-[11px] text-slate-400">Total Revenue</span>
              <h2 className="mt-[5px] text-2xl font-[750] text-slate-900">
                {data.yearRevenue}
              </h2>
            </div>
          </div>

          <RevenueChart revenueData={data.revenueData} />
        </section>

        <section className={panelClass}>
          <PanelHeading
            title="Inventory Alerts"
            subtitle="Products that need restocking"
          >
            <span className="grid size-[26px] place-items-center rounded-full bg-red-50 text-[11px] font-bold text-red-600">
              {lowStockProducts.length}
            </span>
          </PanelHeading>

          <div className="flex flex-col">
            {lowStockProducts.map((product) => (
              <div
                className="flex items-center gap-2.5 border-b border-slate-100 py-[13px]"
                key={product.sku}
              >
                <div className="grid size-[35px] min-w-[35px] place-items-center rounded-[7px] bg-blue-50 text-blue-600">
                  <Package size={18} />
                </div>

                <div className="flex min-w-0 flex-1 flex-col gap-1">
                  <strong className="truncate text-[11px] text-slate-700">
                    {product.name}
                  </strong>
                  <span className="text-[10px] text-slate-400">{product.sku}</span>
                </div>

                <div className="flex flex-col items-end gap-1">
                  <strong className="text-xs text-red-600">{product.stock}</strong>
                  <span className="text-[9px] text-slate-400">
                    Min: {product.minimum}
                  </span>
                </div>
              </div>
            ))}
          </div>

          <button
            type="button"
            className={panelLinkClass}
            onClick={() => navigate("/products")}
          >
            View inventory
            <ChevronRight size={16} />
          </button>
        </section>

      </div>

      {/* RECENT TRANSACTIONS */}

      <section className={panelClass}>
        <PanelHeading
          title="Recent Transactions"
          subtitle={`Latest sales and rentals: ${periodLabel}`}
        >
          <span className="text-[11px] font-semibold text-blue-600">
            Recent Activity
          </span>
        </PanelHeading>

        <div className="w-full overflow-x-auto">
          <table className="w-full min-w-[650px] border-collapse min-[551px]:min-w-0">
            <thead>
              <tr>
                {["Transaction ID", "Customer", "Type", "Date", "Amount", "Status"].map(
                  (heading) => (
                    <th
                      key={heading}
                      className="bg-slate-50 p-3 text-left text-[10px] font-semibold whitespace-nowrap text-slate-500"
                    >
                      {heading}
                    </th>
                  )
                )}
              </tr>
            </thead>

            <tbody>
              {transactions.map((transaction) => (
                <tr key={transaction.id}>
                  <td className={`${cellClass} font-bold text-blue-600`}>
                    {transaction.id}
                  </td>

                  <td className={`${cellClass} text-slate-600`}>
                    {transaction.customer}
                  </td>

                  <td className={`${cellClass} text-slate-600`}>
                    <span
                      className={`${badgeClass} ${
                        typeStyles[transaction.type.toLowerCase()] || ""
                      }`}
                    >
                      {transaction.type}
                    </span>
                  </td>

                  <td className={`${cellClass} text-slate-600`}>
                    {transaction.date}
                  </td>

                  <td className={`${cellClass} font-bold text-slate-900`}>
                    {transaction.amount}
                  </td>

                  <td className={`${cellClass} text-slate-600`}>
                    <span
                      className={`${badgeClass} ${
                        statusStyles[transaction.status.toLowerCase()] || ""
                      }`}
                    >
                      {transaction.status}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* UPCOMING RENTAL RETURNS */}

      <section className={panelClass}>
        <PanelHeading
          title="Upcoming Rental Returns"
          subtitle="Keep track of upcoming rental deadlines"
        >
          <Clock size={20} className="text-blue-600" />
        </PanelHeading>

        <div className="flex flex-col">
          {upcomingReturns.map((item) => (
            <div
              className="flex items-center gap-3 border-b border-slate-100 py-[13px]"
              key={item.id}
            >
              <div className="grid size-[38px] min-w-[38px] place-items-center rounded-[7px] bg-blue-50 text-blue-600">
                <CalendarDays size={19} />
              </div>

              <div className="flex min-w-0 flex-1 flex-col gap-[5px]">
                <strong className="text-[11px] text-slate-700">{item.product}</strong>
                <span className="text-[10px] text-slate-400">{item.customer}</span>
              </div>

              <div className="flex flex-col items-end gap-[5px]">
                <strong className="text-[10px] text-slate-700">{item.date}</strong>
                <span className="text-[9px] text-blue-600">{item.time}</span>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* OVERDUE RENTAL NOTICE */}

      {data.overdueCount > 0 && (
      <section className="flex flex-wrap items-start justify-between gap-[15px] rounded-[9px] border border-red-200 bg-[#fff7f7] p-3.5 min-[551px]:flex-nowrap min-[551px]:items-center min-[551px]:px-5 min-[551px]:py-[17px]">
        <div className="grid size-10 min-w-10 place-items-center rounded-lg bg-red-100 text-red-600">
          <AlertTriangle size={21} />
        </div>

        <div className="min-w-0 flex-1">
          <h3 className="text-sm font-bold text-slate-800">{data.overdueCount} Overdue Rentals</h3>
          <p className="mt-1 text-xs text-slate-500">
            Some rental items have passed their scheduled return dates.
            Please review them.
          </p>
        </div>

        <button
          type="button"
          className="flex cursor-pointer items-center gap-[5px] rounded-md border border-red-200 bg-white px-[13px] py-2 text-[11px] font-semibold text-red-600 hover:bg-red-50"
          onClick={() => navigate("/rentals")}
        >
          View rentals
          <ChevronRight size={16} />
        </button>
      </section>
      )}

    </div>
  );
}