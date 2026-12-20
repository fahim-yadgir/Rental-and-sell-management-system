import {
  Package,
  ShoppingCart,
  CalendarDays,
  AlertTriangle,
  Wallet,
  TrendingUp,
  ArrowUpRight,
  Clock,
  IndianRupee,
  Boxes,
  ChevronRight,
  Users,
} from "lucide-react";

import { useNavigate } from "react-router-dom";

const statistics = [
  {
    title: "Total Products",
    value: "1,248",
    change: "+8.2%",
    description: "Compared to last month",
    icon: Package,
    color: "blue",
  },
  {
    title: "Total Customers",
    value: "520",
    change: "+6.5%",
    description: "Registered customers",
    icon: Users,
    color: "purple",
  },
  {
    title: "Today's Sales",
    value: "₹24,850",
    change: "+12.5%",
    description: "Compared to yesterday",
    icon: ShoppingCart,
    color: "green",
  },
  {
    title: "Active Rentals",
    value: "86",
    change: "+5.4%",
    description: "Currently rented items",
    icon: CalendarDays,
    color: "orange",
  },
];

const revenueData = [
  { month: "Jan", sales: 42000, rentals: 18000 },
  { month: "Feb", sales: 51000, rentals: 22000 },
  { month: "Mar", sales: 46000, rentals: 25000 },
  { month: "Apr", sales: 62000, rentals: 28000 },
  { month: "May", sales: 55000, rentals: 31000 },
  { month: "Jun", sales: 72000, rentals: 35000 },
  { month: "Jul", sales: 68000, rentals: 39000 },
  { month: "Aug", sales: 85000, rentals: 42000 },
  { month: "Sep", sales: 78000, rentals: 38000 },
  { month: "Oct", sales: 92000, rentals: 48000 },
  { month: "Nov", sales: 88000, rentals: 52000 },
  { month: "Dec", sales: 105000, rentals: 58000 },
];

const transactions = [
  {
    id: "INV-2026-001",
    customer: "Rahul Sharma",
    type: "Sale",
    date: "20 Dec 2026",
    amount: "₹12,500",
    status: "Paid",
  },
  {
    id: "RNT-2026-014",
    customer: "Amit Enterprises",
    type: "Rental",
    date: "20 Dec 2026",
    amount: "₹8,000",
    status: "Pending",
  },
  {
    id: "INV-2026-002",
    customer: "Priya Deshmukh",
    type: "Sale",
    date: "19 Dec 2026",
    amount: "₹5,400",
    status: "Paid",
  },
  {
    id: "RNT-2026-013",
    customer: "Creative Events",
    type: "Rental",
    date: "19 Dec 2026",
    amount: "₹15,000",
    status: "Partial",
  },
];

const lowStockProducts = [
  {
    name: "Wireless Microphone",
    sku: "MIC-001",
    stock: 2,
    minimum: 10,
  },
  {
    name: "LED Projector",
    sku: "PRJ-002",
    stock: 3,
    minimum: 8,
  },
  {
    name: "Office Chair",
    sku: "CHR-003",
    stock: 4,
    minimum: 12,
  },
];

const upcomingReturns = [
  {
    customer: "Amit Enterprises",
    product: "DSLR Camera",
    date: "21 Dec 2026",
    time: "Tomorrow",
  },
  {
    customer: "Creative Events",
    product: "LED Projector",
    date: "22 Dec 2026",
    time: "In 2 days",
  },
  {
    customer: "Rohit Kumar",
    product: "Wireless Microphone",
    date: "23 Dec 2026",
    time: "In 3 days",
  },
];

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

function RevenueChart() {
  const maximum = Math.max(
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

  return (
    <div className="flex min-w-0 flex-col gap-4 text-slate-800 min-[551px]:gap-[22px]">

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

        <div className="hidden items-center gap-[9px] rounded-[7px] border border-slate-200 bg-white px-[13px] py-2.5 text-[10px] text-slate-500 min-[551px]:flex min-[801px]:text-xs">
          <CalendarDays size={16} />
          <span>20 December 2026</span>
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

                <span className="flex items-center gap-[3px] text-[10px] font-semibold text-green-600">
                  <ArrowUpRight size={14} />
                  {item.change}
                </span>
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
            <span className="block text-[11px] text-slate-500">Monthly Revenue</span>
            <h3 className="my-[5px] text-xl font-[750] text-slate-900">₹4,85,600</h3>
            <small className="flex items-center gap-1 text-[10px] text-green-600">
              <TrendingUp size={12} />
              14.8% this month
            </small>
          </div>
        </div>

        <div className="flex items-center gap-3.5 rounded-[9px] border border-slate-200 bg-white p-[18px]">
          <div className="grid size-[43px] min-w-[43px] place-items-center rounded-lg bg-blue-50 text-blue-600">
            <Wallet size={20} />
          </div>

          <div className="min-w-0">
            <span className="block text-[11px] text-slate-500">Pending Payments</span>
            <h3 className="my-[5px] text-xl font-[750] text-slate-900">₹32,450</h3>
            <small className="flex items-center gap-1 text-[10px] text-slate-400">
              12 outstanding invoices
            </small>
          </div>
        </div>

        <div className="flex items-center gap-3.5 rounded-[9px] border border-slate-200 bg-white p-[18px]">
          <div className="grid size-[43px] min-w-[43px] place-items-center rounded-lg bg-blue-50 text-blue-600">
            <Boxes size={20} />
          </div>

          <div className="min-w-0">
            <span className="block text-[11px] text-slate-500">Available Stock</span>
            <h3 className="my-[5px] text-xl font-[750] text-slate-900">1,084 Units</h3>
            <small className="flex items-center gap-1 text-[10px] text-slate-400">
              Across all products
            </small>
          </div>
        </div>

      </div>

      {/* REVENUE AND INVENTORY */}

      <div className="grid grid-cols-1 gap-4 min-[1201px]:grid-cols-[minmax(0,1.7fr)_minmax(280px,1fr)]">

        <section className={panelClass}>
          <PanelHeading
            title="Revenue Overview"
            subtitle="Sales and rental revenue throughout the year"
          >
            <span className="rounded-[5px] border border-slate-200 px-3 py-[7px] text-[11px] text-slate-500">
              2026
            </span>
          </PanelHeading>

          <div className="mb-[22px] flex items-center justify-between">
            <div>
              <span className="text-[11px] text-slate-400">Total Revenue</span>
              <h2 className="mt-[5px] text-2xl font-[750] text-slate-900">
                ₹14,85,000
              </h2>
            </div>

            <span className="flex items-center gap-[5px] rounded-[5px] bg-green-50 px-2.5 py-[7px] text-[10px] font-bold text-green-600">
              <TrendingUp size={14} />
              18.6%
            </span>
          </div>

          <RevenueChart />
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
          subtitle="Latest sales and rental transactions"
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
              key={`${item.customer}-${item.product}`}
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

      <section className="flex flex-wrap items-start justify-between gap-[15px] rounded-[9px] border border-red-200 bg-[#fff7f7] p-3.5 min-[551px]:flex-nowrap min-[551px]:items-center min-[551px]:px-5 min-[551px]:py-[17px]">
        <div className="grid size-10 min-w-10 place-items-center rounded-lg bg-red-100 text-red-600">
          <AlertTriangle size={21} />
        </div>

        <div className="min-w-0 flex-1">
          <h3 className="text-sm font-bold text-slate-800">7 Overdue Rentals</h3>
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

    </div>
  );
}