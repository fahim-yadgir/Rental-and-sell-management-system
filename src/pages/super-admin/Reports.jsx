import { useMemo, useState } from "react";
import {
  Download,
  TrendingUp,
  Store,
  Users,
  CreditCard,
  CalendarDays,
  RefreshCw,
  IndianRupee,
  Activity,
} from "lucide-react";

import { btnSecondary } from "../../components/ui/classes";
import {
  PageHeader,
  SummaryGrid,
  SummaryCard,
  PanelHeading,
  SearchBox,
  TableWrap,
  StatusBadge,
  DetailRows,
  TotalBox,
  pageStack,
  panelClass,
  toolbarClass,
  selectClass,
  rowClass,
  tdClass,
} from "../../components/ui/common";
import DateFilter, { emptyDateFilter, inDateRange } from "../../components/ui/DateFilter";
import PaymentMethodFilter from "../../components/ui/PaymentMethodFilter";

const initialTransactions = [
  { id: "TXN-1001", shop: "Tech World", owner: "Rahul Sharma", plan: "Pro", amount: 4999, method: "UPI", date: "2026-12-18", status: "Successful" },
  { id: "TXN-1002", shop: "Modern Furniture", owner: "Amit Patil", plan: "Plus", amount: 2499, method: "Card", date: "2026-12-17", status: "Successful" },
  { id: "TXN-1003", shop: "Camera House", owner: "Sameer Khan", plan: "Basic", amount: 999, method: "Cash", date: "2026-12-16", status: "Pending" },
  { id: "TXN-1004", shop: "Tool Rental Hub", owner: "Vijay More", plan: "Pro", amount: 4999, method: "Bank Transfer", date: "2026-12-15", status: "Successful" },
  { id: "TXN-1005", shop: "Event Solutions", owner: "Rohit Joshi", plan: "Plus", amount: 2499, method: "UPI", date: "2026-12-14", status: "Failed" },
  { id: "TXN-1006", shop: "City Electronics", owner: "Sahil Shaikh", plan: "Basic", amount: 999, method: "Cash", date: "2026-12-12", status: "Successful" },
  { id: "TXN-1007", shop: "Royal Decor", owner: "Nikhil Desai", plan: "Pro", amount: 4999, method: "Card", date: "2026-12-10", status: "Successful" },
  { id: "TXN-1008", shop: "Furniture Point", owner: "Akash Jadhav", plan: "Plus", amount: 2499, method: "Online", date: "2026-12-08", status: "Pending" },
];

const monthlyData = [
  { month: "Jan", revenue: 18000 },
  { month: "Feb", revenue: 22000 },
  { month: "Mar", revenue: 19500 },
  { month: "Apr", revenue: 28000 },
  { month: "May", revenue: 25000 },
  { month: "Jun", revenue: 32000 },
  { month: "Jul", revenue: 30000 },
  { month: "Aug", revenue: 38000 },
  { month: "Sep", revenue: 35000 },
  { month: "Oct", revenue: 42000 },
  { month: "Nov", revenue: 46000 },
  { month: "Dec", revenue: 52000 },
];

const yAxisLabels = ["₹60k", "₹45k", "₹30k", "₹15k", "₹0"];

const plans = [
  { name: "Basic", shops: 42, dot: "bg-amber-500" },
  { name: "Plus", shops: 31, dot: "bg-blue-500" },
  { name: "Pro", shops: 23, dot: "bg-green-500" },
];


const transactionHeadings = [
  "Transaction ID",
  "Shop",
  "Owner",
  "Plan",
  "Amount",
  "Date",
  "Status",
];

// Maps a transaction status to a StatusBadge tone from common.jsx
const statusTone = {
  Successful: "green",
  Pending: "amber",
  Failed: "red",
};

const formatCurrency = (amount) =>
  new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 0,
  }).format(amount);

const sumAmount = (list) => list.reduce((sum, item) => sum + item.amount, 0);

export default function Reports() {
  const [transactions] = useState(initialTransactions);
  const [dateFilter, setDateFilter] = useState(emptyDateFilter);
  const [methodFilter, setMethodFilter] = useState("all");
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("All");

  const scoped = transactions.filter((item) => (methodFilter === "all" || item.method === methodFilter) && inDateRange(item.date, dateFilter));

  const successful = scoped.filter((item) => item.status === "Successful");
  const pending = scoped.filter((item) => item.status === "Pending");
  const failed = scoped.filter((item) => item.status === "Failed");

  const totalRevenue = sumAmount(successful);
  const pendingRevenue = sumAmount(pending);
  const failedRevenue = sumAmount(failed);

  const filteredTransactions = useMemo(() => {
    const query = search.toLowerCase();

    return scoped.filter((item) => {
      const matchesSearch =
        item.id.toLowerCase().includes(query) ||
        item.shop.toLowerCase().includes(query) ||
        item.owner.toLowerCase().includes(query);

      const matchesStatus =
        statusFilter === "All" || item.status === statusFilter;

      return matchesSearch && matchesStatus;
    });
  }, [scoped, search, statusFilter]);

  const exportCSV = () => {
    const headers = ["Transaction ID", "Shop", "Owner", "Plan", "Amount", "Date", "Status"];

    const rows = filteredTransactions.map((item) => [
      item.id,
      item.shop,
      item.owner,
      item.plan,
      item.amount,
      item.date,
      item.status,
    ]);

    const csv = [headers, ...rows]
      .map((row) =>
        row.map((value) => `"${String(value).replace(/"/g, '""')}"`).join(",")
      )
      .join("\n");

    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = "platform-reports.csv";
    link.click();
    URL.revokeObjectURL(url);
  };

  const resetFilters = () => {
    setSearch("");
    setStatusFilter("All");
  };

  const maxRevenue = Math.max(...monthlyData.map((item) => item.revenue));
  const yearRevenue = monthlyData.reduce((sum, item) => sum + item.revenue, 0);
  const totalPlanShops = plans.reduce((sum, plan) => sum + plan.shops, 0);

  return (
    <div className={pageStack}>
      {/* HEADER */}

      <PageHeader
        title="Platform Reports"
        subtitle="Monitor platform performance, subscriptions and revenue."
      >
        <button type="button" className={btnSecondary} onClick={exportCSV}>
          <Download size={16} />
          Export Report
        </button>
      </PageHeader>

      {/* PERIOD BAR */}

      <div className="flex flex-col items-start justify-between gap-3 min-[701px]:flex-row min-[701px]:items-center">
        <div className="flex h-10 items-center gap-2 rounded-[7px] border border-slate-200 bg-white px-[11px] text-blue-600">
          <CalendarDays size={16} />
          <PaymentMethodFilter value={methodFilter} onChange={setMethodFilter} />
          <DateFilter value={dateFilter} onChange={setDateFilter} />
        </div>

        <span className="text-[11px] text-slate-400">
          Showing illustrative demo data
        </span>
      </div>

      {/* SUMMARY CARDS */}

      <SummaryGrid>
        <SummaryCard
          icon={IndianRupee}
          tone="amber"
          label="Total Collected Revenue"
          value={formatCurrency(totalRevenue)}
          hint={
            <span className="inline-flex items-center gap-1">
              <TrendingUp size={13} className="text-green-600" />
              Successful payments
            </span>
          }
        />
        <SummaryCard
          icon={Store}
          tone="blue"
          label="Registered Shops"
          value="128"
          hint="Demo platform figure"
        />
        <SummaryCard
          icon={Users}
          tone="green"
          label="Registered Owners"
          value="124"
          hint="Demo platform figure"
        />
        <SummaryCard
          icon={CreditCard}
          tone="slate"
          label="Active Subscriptions"
          value="96"
          hint="Demo platform figure"
        />
      </SummaryGrid>

      {/* REVENUE CHART */}

      <section className={panelClass}>
        <PanelHeading
          title="Revenue Overview"
          subtitle="Illustrative monthly platform revenue"
          badge={formatCurrency(yearRevenue)}
        />

        <div className="flex h-[220px] gap-[7px] px-[17px] pt-2.5 pb-[17px] min-[701px]:h-[260px] min-[701px]:gap-3 min-[701px]:px-5 min-[701px]:pb-5">
          <div className="flex flex-col justify-between pb-[26px] text-right text-[10px] text-slate-400">
            {yAxisLabels.map((label) => (
              <span key={label}>{label}</span>
            ))}
          </div>

          <div className="relative flex min-w-0 flex-1 flex-col">
            <div className="absolute inset-x-0 top-0 bottom-[26px] flex flex-col justify-between">
              {yAxisLabels.map((label) => (
                <span
                  key={label}
                  className="w-full border-t border-dashed border-slate-200"
                />
              ))}
            </div>

            <div className="relative z-[1] flex flex-1 justify-around gap-[3px] min-[701px]:gap-[7px]">
              {monthlyData.map((item) => (
                <div
                  key={item.month}
                  className="flex min-w-0 flex-1 flex-col items-center justify-end"
                >
                  <div className="flex h-full w-full items-end justify-center">
                    <div
                      className="min-h-[3px] w-[65%] cursor-pointer rounded-t-[5px] bg-blue-600 transition-opacity duration-200 hover:opacity-70 min-[701px]:w-[min(30px,75%)]"
                      style={{ height: `${(item.revenue / maxRevenue) * 100}%` }}
                      title={`${item.month}: ${formatCurrency(item.revenue)}`}
                    />
                  </div>
                  <span className="mt-[9px] text-[9px] text-slate-400 min-[701px]:text-[10px]">
                    {item.month}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* PAYMENT + PLAN OVERVIEW */}

      <div className="grid grid-cols-1 gap-5 min-[701px]:grid-cols-2">
        <section className={panelClass}>
          <PanelHeading
            title="Payment Overview"
            subtitle="Transaction status summary"
          >
            <Activity size={18} className="text-blue-600" />
          </PanelHeading>

          <div className="px-[17px] pb-[17px] min-[701px]:px-5 min-[701px]:pb-5">
            <DetailRows
              rows={[
                ["Successful payments", successful.length],
                ["Pending payments", pending.length],
                ["Failed payments", failed.length],
              ]}
            />

            <div className="mt-3">
              <TotalBox
                rows={[
                  ["Pending amount", formatCurrency(pendingRevenue)],
                  ["Failed amount", formatCurrency(failedRevenue)],
                ]}
              />
            </div>
          </div>
        </section>

        <section className={panelClass}>
          <PanelHeading
            title="Subscription Plans"
            subtitle="Illustrative plan distribution"
          >
            <CreditCard size={18} className="text-blue-600" />
          </PanelHeading>

          <div className="px-[17px] pb-[17px] min-[701px]:px-5 min-[701px]:pb-5">
            {plans.map((plan) => (
              <div key={plan.name} className="mb-[19px] last:mb-0">
                <div className="flex items-center justify-between text-[11px] text-slate-500">
                  <div className="flex items-center gap-2">
                    <span className={`size-[9px] rounded-full ${plan.dot}`} />
                    {plan.name}
                  </div>
                  <strong className="text-slate-700">{plan.shops} shops</strong>
                </div>

                <div className="mt-[9px] h-1.5 overflow-hidden rounded-full bg-slate-100">
                  <span
                    className={`block h-full rounded-full ${plan.dot}`}
                    style={{
                      width: `${Math.round((plan.shops / totalPlanShops) * 100)}%`,
                    }}
                  />
                </div>
              </div>
            ))}
          </div>
        </section>
      </div>

      {/* TRANSACTIONS */}

      <section className={panelClass}>
        <PanelHeading
          title="Transaction Report"
          subtitle="Subscription payment history"
        >
          <button
            type="button"
            className={`${btnSecondary} w-full min-[701px]:w-auto`}
            onClick={resetFilters}
          >
            <RefreshCw size={14} />
            Reset Filters
          </button>
        </PanelHeading>

        <div className={toolbarClass}>
          <SearchBox
            value={search}
            onChange={setSearch}
            placeholder="Search shop, owner or transaction..."
            width={280}
          />

          <select
            value={statusFilter}
            onChange={(event) => setStatusFilter(event.target.value)}
            className={selectClass}
          >
            <option value="All">All Status</option>
            <option value="Successful">Successful</option>
            <option value="Pending">Pending</option>
            <option value="Failed">Failed</option>
          </select>
        </div>

        <TableWrap minWidth={760} headings={transactionHeadings}>
          {filteredTransactions.length > 0 ? (
            filteredTransactions.map((item) => (
              <tr key={item.id} className={rowClass}>
                <td className={`${tdClass} font-semibold text-blue-600`}>
                  {item.id}
                </td>
                <td className={`${tdClass} text-slate-600`}>{item.shop}</td>
                <td className={`${tdClass} text-slate-600`}>{item.owner}</td>
                <td className={tdClass}>
                  <StatusBadge tone="blue">{item.plan}</StatusBadge>
                </td>
                <td className={`${tdClass} font-semibold text-slate-800`}>
                  {formatCurrency(item.amount)}
                </td>
                <td className={`${tdClass} text-slate-600`}>{item.date}</td>
                <td className={tdClass}>
                  <StatusBadge tone={statusTone[item.status] || "slate"}>
                    {item.status}
                  </StatusBadge>
                </td>
              </tr>
            ))
          ) : (
            <tr>
              <td
                colSpan={transactionHeadings.length}
                className="px-[15px] py-10 text-center text-xs text-slate-400"
              >
                No transactions found.
              </td>
            </tr>
          )}
        </TableWrap>
      </section>
    </div>
  );
}