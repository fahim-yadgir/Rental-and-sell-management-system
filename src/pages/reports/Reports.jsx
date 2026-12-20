import { useMemo, useState } from "react";
import {
  BarChart3,
  TrendingUp,
  ShoppingCart,
  CalendarDays,
  Download,
  IndianRupee,
  Package,
  FileText,
} from "lucide-react";

import { btnSecondary, formInput } from "../../components/ui/classes";
import {
  FilterTabs,
  PageHeader,
  StatusBadge,
  SummaryCard,
  SummaryGrid,
  TableWrap,
  footerClass,
  pageStack,
  panelClass,
  rowClass,
  tdClass,
} from "../../components/ui/common";

const initialReports = [
  {
    id: 1,
    date: "2026-12-20",
    type: "Sale",
    reference: "SAL-2026-001",
    party: "Rahul Sharma",
    amount: 12500,
    status: "Paid",
  },
  {
    id: 2,
    date: "2026-12-19",
    type: "Rental",
    reference: "RNT-2026-004",
    party: "Amit Patil",
    amount: 8500,
    status: "Partial",
  },
  {
    id: 3,
    date: "2026-12-18",
    type: "Purchase",
    reference: "PUR-2026-003",
    party: "ABC Suppliers",
    amount: 15000,
    status: "Paid",
  },
  {
    id: 4,
    date: "2026-12-17",
    type: "Expense",
    reference: "EXP-2026-002",
    party: "Shop Electricity",
    amount: 2500,
    status: "Paid",
  },
  {
    id: 5,
    date: "2026-12-16",
    type: "Sale",
    reference: "SAL-2026-002",
    party: "Sneha Joshi",
    amount: 6500,
    status: "Pending",
  },
  {
    id: 6,
    date: "2026-12-15",
    type: "Rental",
    reference: "RNT-2026-005",
    party: "Vikas More",
    amount: 4200,
    status: "Paid",
  },
];

const money = (amount) =>
  new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 0,
  }).format(amount || 0);

export default function Reports() {
  const [records] = useState(initialReports);
  const [activeReport, setActiveReport] = useState("All");
  const [dateRange, setDateRange] = useState("all");
  const [search, setSearch] = useState("");

  const filteredRecords = useMemo(() => {
    const today = new Date("2026-12-20");
    const startDate = new Date(today);

    if (dateRange === "7days") {
      startDate.setDate(today.getDate() - 7);
    } else if (dateRange === "30days") {
      startDate.setDate(today.getDate() - 30);
    } else if (dateRange === "90days") {
      startDate.setDate(today.getDate() - 90);
    }

    return records.filter((record) => {
      const matchesType =
        activeReport === "All" || record.type === activeReport;

      const recordDate = new Date(record.date + "T00:00:00");
      const matchesDate =
        dateRange === "all" || recordDate >= startDate;

      const matchesSearch =
        record.reference.toLowerCase().includes(search.toLowerCase()) ||
        record.party.toLowerCase().includes(search.toLowerCase());

      return matchesType && matchesDate && matchesSearch;
    });
  }, [records, activeReport, dateRange, search]);

  const totals = useMemo(() => {
    const sales = filteredRecords
      .filter((r) => r.type === "Sale")
      .reduce((sum, r) => sum + r.amount, 0);

    const rentals = filteredRecords
      .filter((r) => r.type === "Rental")
      .reduce((sum, r) => sum + r.amount, 0);

    const purchases = filteredRecords
      .filter((r) => r.type === "Purchase")
      .reduce((sum, r) => sum + r.amount, 0);

    const expenses = filteredRecords
      .filter((r) => r.type === "Expense")
      .reduce((sum, r) => sum + r.amount, 0);

    const revenue = sales + rentals;

    return {
      sales,
      rentals,
      purchases,
      expenses,
      revenue,
      profit: revenue - purchases - expenses,
    };
  }, [filteredRecords]);

  const exportCSV = () => {
    const headers = [
      "Date",
      "Type",
      "Reference",
      "Party",
      "Amount",
      "Status",
    ];

    const rows = filteredRecords.map((record) => [
      record.date,
      record.type,
      record.reference,
      record.party,
      record.amount,
      record.status,
    ]);

    const csv = [headers, ...rows]
      .map((row) =>
        row
          .map((value) => `"${String(value).replace(/"/g, '""')}"`)
          .join(",")
      )
      .join("\n");

    const blob = new Blob([csv], {
      type: "text/csv;charset=utf-8;",
    });

    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = "business-report.csv";
    link.click();
    URL.revokeObjectURL(url);
  };

  const reportTypes = [
    "All",
    "Sale",
    "Rental",
    "Purchase",
    "Expense",
  ];

  const maxAmount = Math.max(
    totals.sales,
    totals.rentals,
    totals.purchases,
    totals.expenses,
    1
  );

  const chartItems = [
    { label: "Sales", amount: totals.sales, className: "sales" },
    { label: "Rentals", amount: totals.rentals, className: "rentals" },
    { label: "Purchases", amount: totals.purchases, className: "purchases" },
    { label: "Expenses", amount: totals.expenses, className: "expenses" },
  ];

  const barColors = {
    sales: "bg-blue-600",
    rentals: "bg-green-500",
    purchases: "bg-amber-500",
    expenses: "bg-red-500",
  };

  const typeTone = {
    Sale: "blue",
    Rental: "green",
    Purchase: "amber",
    Expense: "red",
  };

  const statusTone = {
    Paid: "green",
    Partial: "amber",
    Pending: "red",
  };

  const panelHeader = (title, subtitle, Icon) => (
    <div className="flex items-start justify-between gap-4 border-b border-slate-100 p-[17px] min-[701px]:p-5">
      <div>
        <h2 className="text-base font-semibold text-slate-800">{title}</h2>
        <p className="mt-[5px] text-xs text-slate-500">{subtitle}</p>
      </div>
      <Icon size={20} className="shrink-0 text-slate-400" />
    </div>
  );

  return (
    <div className={pageStack}>
      {/* HEADER */}

      <PageHeader
        title="Reports & Analytics"
        subtitle="Track your business performance and financial activity."
      >
        <button className={btnSecondary} onClick={exportCSV}>
          <Download size={16} />
          Export CSV
        </button>
      </PageHeader>

      {/* FILTER BAR */}

      <div className="flex flex-col gap-2.5 min-[701px]:flex-row min-[701px]:items-center min-[701px]:gap-4">
        <div className="relative">
          <CalendarDays
            size={17}
            className="pointer-events-none absolute top-1/2 left-[11px] -translate-y-1/2 text-slate-400"
          />

          <select
            value={dateRange}
            onChange={(e) => setDateRange(e.target.value)}
            className={`${formInput} pl-[34px] min-[701px]:w-[200px]`}
          >
            <option value="all">All Time</option>
            <option value="7days">Last 7 Days</option>
            <option value="30days">Last 30 Days</option>
            <option value="90days">Last 90 Days</option>
          </select>
        </div>

        <input
          type="text"
          placeholder="Search reference or party..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className={`${formInput} min-[701px]:w-[300px]`}
        />
      </div>

      {/* SUMMARY CARDS */}

      <SummaryGrid>
        <SummaryCard
          icon={IndianRupee}
          tone="blue"
          label="Total Revenue"
          value={money(totals.revenue)}
          hint="Sales + Rental income"
        />
        <SummaryCard
          icon={ShoppingCart}
          tone="green"
          label="Sales Revenue"
          value={money(totals.sales)}
          hint="Product sales"
        />
        <SummaryCard
          icon={CalendarDays}
          tone="amber"
          label="Rental Revenue"
          value={money(totals.rentals)}
          hint="Rental transactions"
        />
        <SummaryCard
          icon={TrendingUp}
          tone={totals.profit >= 0 ? "green" : "red"}
          label="Estimated Profit"
          value={money(totals.profit)}
          hint="Revenue - purchases - expenses"
        />
      </SummaryGrid>

      {/* CHART + SUMMARY */}

      <div className="grid grid-cols-1 gap-4 min-[1101px]:grid-cols-[1.4fr_1fr] min-[701px]:gap-[22px]">
        <section className={panelClass}>
          {panelHeader(
            "Financial Overview",
            "Income and business spending",
            BarChart3
          )}

          <div className="flex flex-col gap-[18px] p-[17px] min-[701px]:p-5">
            {chartItems.map((item) => (
              <div key={item.label}>
                <div className="mb-2 flex items-center justify-between text-xs">
                  <span className="font-medium text-slate-600">
                    {item.label}
                  </span>
                  <strong className="font-bold text-slate-800">
                    {money(item.amount)}
                  </strong>
                </div>

                <div className="h-2.5 overflow-hidden rounded-full bg-slate-100">
                  <div
                    className={`h-full rounded-full transition-[width] duration-500 ${barColors[item.className]}`}
                    style={{ width: `${(item.amount / maxAmount) * 100}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
        </section>

        <section className={panelClass}>
          {panelHeader(
            "Business Summary",
            "Selected period breakdown",
            FileText
          )}

          <div className="p-[17px] min-[701px]:p-5">
            {[
              ["Sales Revenue", totals.sales, "text-green-600"],
              ["Rental Revenue", totals.rentals, "text-green-600"],
              ["Purchases", totals.purchases, "text-slate-800"],
              ["Expenses", totals.expenses, "text-slate-800"],
            ].map(([label, value, color]) => (
              <div
                key={label}
                className="flex items-center justify-between border-b border-slate-100 py-3 text-xs"
              >
                <span className="text-slate-500">{label}</span>
                <strong className={`font-bold ${color}`}>{money(value)}</strong>
              </div>
            ))}

            <div className="mt-1 flex items-center justify-between rounded-lg bg-blue-50 px-3.5 py-3 text-[13px]">
              <span className="font-semibold text-slate-600">
                Estimated Profit
              </span>
              <strong className="text-base font-bold text-blue-600">
                {money(totals.profit)}
              </strong>
            </div>
          </div>
        </section>
      </div>

      {/* TRANSACTIONS */}

      <section className={panelClass}>
        {panelHeader(
          "Transaction Reports",
          "View transactions by category and status.",
          Package
        )}

        <div className="border-b border-slate-200 bg-slate-50 p-[13px] min-[701px]:px-5 min-[701px]:py-3.5">
          <FilterTabs
            items={reportTypes.map((type) => ({
              value: type,
              label: type === "All" ? "All Transactions" : type,
            }))}
            value={activeReport}
            onChange={setActiveReport}
          />
        </div>

        <TableWrap
          minWidth={760}
          headings={[
            "Date",
            "Type",
            "Reference",
            "Party",
            "Amount",
            "Status",
          ]}
        >
          {filteredRecords.length > 0 ? (
            filteredRecords.map((record) => (
              <tr key={record.id} className={rowClass}>
                <td className={`${tdClass} text-slate-600`}>{record.date}</td>
                <td className={tdClass}>
                  <StatusBadge tone={typeTone[record.type] || "slate"}>
                    {record.type}
                  </StatusBadge>
                </td>
                <td className={`${tdClass} font-bold text-blue-600`}>
                  {record.reference}
                </td>
                <td className={`${tdClass} font-semibold text-slate-800`}>
                  {record.party}
                </td>
                <td className={`${tdClass} font-bold text-slate-800`}>
                  {money(record.amount)}
                </td>
                <td className={tdClass}>
                  <StatusBadge tone={statusTone[record.status] || "slate"}>
                    {record.status}
                  </StatusBadge>
                </td>
              </tr>
            ))
          ) : (
            <tr>
              <td
                colSpan="6"
                className="px-[15px] py-10 text-center text-xs text-slate-400"
              >
                No transactions found.
              </td>
            </tr>
          )}
        </TableWrap>

        <div className={footerClass}>
          Showing {filteredRecords.length} transactions
        </div>
      </section>

      {/* NOTE */}

      <div className="flex items-start gap-3 rounded-[10px] border border-blue-100 bg-blue-50 px-[18px] py-3.5 text-blue-600">
        <FileText size={17} className="mt-0.5 shrink-0" />
        <p className="text-xs leading-relaxed text-slate-600">
          These are demonstration reports. Live reports will calculate from
          actual sales, rental, purchase, expense and payment records after
          backend integration.
        </p>
      </div>
    </div>
  );
}