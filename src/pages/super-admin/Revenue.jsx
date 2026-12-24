import { useMemo, useState } from "react";
import {
  IndianRupee,
  CreditCard,
  Clock,
  Download,
  Eye,
  ArrowUpRight,
  Wallet,
} from "lucide-react";

import {
  btnPrimary,
  btnSecondary,
  btnDanger,
} from "../../components/ui/classes";
import Modal from "../../components/ui/Modal";
import {
  PageHeader,
  SummaryGrid,
  SummaryCard,
  PanelHeading,
  SearchBox,
  TableWrap,
  StatusBadge,
  TotalBox,
  pageStack,
  panelClass,
  toolbarClass,
  selectClass,
  rowClass,
  tdClass,
  iconButtonHover,
} from "../../components/ui/common";

const initialTransactions = [
  { id: "TXN001", shop: "Royal Furniture", owner: "Rahul Sharma", plan: "Pro", amount: 1999, method: "UPI", date: "2026-12-18", status: "Successful", reference: "UPI123456789" },
  { id: "TXN002", shop: "Tech Rental Hub", owner: "Amit Patil", plan: "Plus", amount: 999, method: "Card", date: "2026-12-17", status: "Successful", reference: "CARD987654321" },
  { id: "TXN003", shop: "Camera World", owner: "Neha Joshi", plan: "Pro", amount: 1999, method: "Net Banking", date: "2026-12-16", status: "Successful", reference: "NB456789123" },
  { id: "TXN004", shop: "Event Equipment Store", owner: "Sahil Khan", plan: "Basic", amount: 499, method: "UPI", date: "2026-12-15", status: "Pending", reference: "UPI456123789" },
  { id: "TXN005", shop: "Medical Equipment Point", owner: "Imran Shaikh", plan: "Business", amount: 4500, method: "Bank Transfer", date: "2026-12-14", status: "Successful", reference: "BT123789456" },
  { id: "TXN006", shop: "Smart Tools Rental", owner: "Vikas More", plan: "Basic", amount: 499, method: "UPI", date: "2026-12-12", status: "Failed", reference: "UPI789456123" },
  { id: "TXN007", shop: "Furniture World", owner: "Rohit Shah", plan: "Plus", amount: 999, method: "Card", date: "2026-12-10", status: "Successful", reference: "CARD123456789" },
];

const monthlyRevenue = [
  { month: "Jan", revenue: 8500 },
  { month: "Feb", revenue: 11200 },
  { month: "Mar", revenue: 9800 },
  { month: "Apr", revenue: 14500 },
  { month: "May", revenue: 16800 },
  { month: "Jun", revenue: 15200 },
  { month: "Jul", revenue: 19000 },
  { month: "Aug", revenue: 21500 },
  { month: "Sep", revenue: 18400 },
  { month: "Oct", revenue: 23800 },
  { month: "Nov", revenue: 25600 },
  { month: "Dec", revenue: 30400 },
];

const yAxisLabels = ["₹30k", "₹22.5k", "₹15k", "₹7.5k", "₹0"];
const paymentMethods = ["Cash", "Online", "UPI", "Card", "Bank Transfer", "Credit Card", "Debit Card", "Cheque", "Other"];
const statuses = ["Successful", "Pending", "Failed"];

const tableHeadings = [
  "Transaction ID",
  "Shop",
  "Plan",
  "Amount",
  "Payment Method",
  "Date",
  "Status",
  "Action",
];

// Value -> StatusBadge tone (see common.jsx)
const statusTone = { Successful: "green", Pending: "amber", Failed: "red" };
const planTone = { Basic: "slate", Plus: "blue", Pro: "green", Business: "amber" };

const summaryDots = [
  { label: "Successful", key: "successfulCount", dot: "bg-green-500" },
  { label: "Pending", key: "pendingCount", dot: "bg-amber-500" },
  { label: "Failed", key: "failedCount", dot: "bg-red-500" },
];

const formatCurrency = (amount) =>
  `₹${Number(amount || 0).toLocaleString("en-IN")}`;

const formatDate = (date) => {
  if (!date) return "—";

  return new Date(`${date}T00:00:00`).toLocaleDateString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
};

// Spacing for content placed under a PanelHeading
const panelBody = "px-[17px] pb-[17px] min-[701px]:px-5 min-[701px]:pb-5";

export default function Revenue() {
  const [transactions, setTransactions] = useState(initialTransactions);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("All");
  const [methodFilter, setMethodFilter] = useState("All");
  const [dateFilter, setDateFilter] = useState("All");
  const [selectedTransaction, setSelectedTransaction] = useState(null);

  const stats = useMemo(() => {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const scoped = transactions.filter((item) => {
      const matchesMethod = methodFilter === "All" || item.method === methodFilter;
      let matchesDate = true;
      if (dateFilter !== "All") {
        const transactionDate = new Date(`${item.date}T00:00:00`);
        if (dateFilter === "This Month") matchesDate = transactionDate.getMonth() === today.getMonth() && transactionDate.getFullYear() === today.getFullYear();
        if (dateFilter === "This Year") matchesDate = transactionDate.getFullYear() === today.getFullYear();
      }
      return matchesMethod && matchesDate;
    });
    const successful = scoped.filter((item) => item.status === "Successful");
    const pending = scoped.filter((item) => item.status === "Pending");
    const failed = scoped.filter((item) => item.status === "Failed");
    const sum = (list) => list.reduce((total, item) => total + Number(item.amount), 0);
    return { totalRevenue: sum(successful), successfulCount: successful.length, pendingAmount: sum(pending), pendingCount: pending.length, failedCount: failed.length };
  }, [transactions, methodFilter, dateFilter]);

  const filteredTransactions = useMemo(() => {
    const term = search.toLowerCase();
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    return transactions.filter((item) => {
      const matchesSearch =
        item.shop.toLowerCase().includes(term) ||
        item.owner.toLowerCase().includes(term) ||
        item.id.toLowerCase().includes(term) ||
        item.reference.toLowerCase().includes(term);

      const matchesStatus =
        statusFilter === "All" || item.status === statusFilter;

      const matchesMethod =
        methodFilter === "All" || item.method === methodFilter;

      let matchesDate = true;

      if (dateFilter !== "All") {
        const transactionDate = new Date(`${item.date}T00:00:00`);

        if (dateFilter === "This Month") {
          matchesDate =
            transactionDate.getMonth() === today.getMonth() &&
            transactionDate.getFullYear() === today.getFullYear();
        }

        if (dateFilter === "This Year") {
          matchesDate = transactionDate.getFullYear() === today.getFullYear();
        }
      }

      return matchesSearch && matchesStatus && matchesMethod && matchesDate;
    });
  }, [transactions, search, statusFilter, methodFilter, dateFilter]);

  const exportCSV = () => {
    const headers = [
      "Transaction ID",
      "Shop",
      "Owner",
      "Plan",
      "Amount",
      "Payment Method",
      "Date",
      "Status",
      "Reference",
    ];

    const rows = filteredTransactions.map((item) => [
      item.id,
      item.shop,
      item.owner,
      item.plan,
      item.amount,
      item.method,
      item.date,
      item.status,
      item.reference,
    ]);

    const csv = [headers, ...rows]
      .map((row) =>
        row
          .map((value) => `"${String(value ?? "").replace(/"/g, '""')}"`)
          .join(",")
      )
      .join("\n");

    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");

    link.href = url;
    link.download = "platform-revenue-transactions.csv";
    link.click();

    URL.revokeObjectURL(url);
  };

  const updateTransactionStatus = (id, status) => {
    setTransactions((prev) =>
      prev.map((item) => (item.id === id ? { ...item, status } : item))
    );

    setSelectedTransaction(null);
  };

  const maxRevenue = Math.max(...monthlyRevenue.map((item) => item.revenue));

  const detailRows = selectedTransaction
    ? [
        ["Shop Name", selectedTransaction.shop],
        ["Owner", selectedTransaction.owner],
        ["Subscription Plan", selectedTransaction.plan],
        ["Amount", formatCurrency(selectedTransaction.amount)],
        ["Payment Method", selectedTransaction.method],
        ["Transaction Date", formatDate(selectedTransaction.date)],
        ["Reference Number", selectedTransaction.reference],
        ["Payment Status", selectedTransaction.status],
      ]
    : [];

  return (
    <div className={pageStack}>
      {/* HEADER */}

      <PageHeader
        title="Platform Revenue"
        subtitle="Monitor subscription income and platform transactions."
      >
        <button type="button" className={btnSecondary} onClick={exportCSV}>
          <Download size={15} />
          Export Transactions
        </button>
      </PageHeader>

      {/* STATS */}

      <SummaryGrid>
        <SummaryCard
          icon={IndianRupee}
          tone="green"
          label="Recorded Successful Revenue"
          value={formatCurrency(stats.totalRevenue)}
          hint={
            <span className="inline-flex items-center gap-1">
              <ArrowUpRight size={13} className="text-green-600" />
              From successful demo transactions
            </span>
          }
        />
        <SummaryCard
          icon={CreditCard}
          tone="blue"
          label="Successful Payments"
          value={stats.successfulCount}
          hint="Completed transactions"
        />
        <SummaryCard
          icon={Clock}
          tone="amber"
          label="Pending Payments"
          value={formatCurrency(stats.pendingAmount)}
          hint={`${stats.pendingCount} pending transactions`}
        />
        <SummaryCard
          icon={Wallet}
          tone="red"
          label="Failed Payments"
          value={stats.failedCount}
          hint="Transactions requiring attention"
        />
      </SummaryGrid>

      {/* REVENUE CHART */}

      <section className={panelClass}>
        <PanelHeading
          title="Revenue Overview"
          subtitle="Illustrative monthly subscription revenue."
          badge="2026"
        />

        <div className="flex h-[220px] gap-[7px] px-[17px] pt-6 pb-[17px] min-[701px]:h-[270px] min-[701px]:gap-3 min-[701px]:px-5 min-[701px]:pb-5">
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
              {monthlyRevenue.map((item) => (
                <div
                  key={item.month}
                  className="flex min-w-0 flex-1 flex-col items-center justify-end"
                >
                  <div className="flex h-full w-full items-end justify-center">
                    <div
                      className="group relative min-h-[3px] w-[65%] cursor-pointer rounded-t-[5px] bg-blue-600 transition-opacity duration-200 hover:opacity-80 min-[701px]:w-[min(30px,75%)]"
                      style={{ height: `${(item.revenue / maxRevenue) * 100}%` }}
                      title={`${item.month}: ${formatCurrency(item.revenue)}`}
                    >
                      <span className="pointer-events-none absolute -top-[22px] left-1/2 hidden -translate-x-1/2 rounded bg-slate-800 px-1.5 py-0.5 text-[9px] whitespace-nowrap text-white group-hover:block">
                        {formatCurrency(item.revenue)}
                      </span>
                    </div>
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

      {/* METHODS + SUMMARY */}

      <div className="grid grid-cols-1 gap-5 min-[701px]:grid-cols-2">
        <section className={panelClass}>
          <PanelHeading
            title="Payment Methods"
            subtitle="Successful payments by method."
          />

          <div className={`${panelBody} flex flex-col gap-[18px]`}>
            {paymentMethods.map((method) => {
              const amount = transactions
                .filter(
                  (item) =>
                    item.method === method && item.status === "Successful"
                )
                .reduce((sum, item) => sum + item.amount, 0);

              const percentage = (amount / (stats.totalRevenue || 1)) * 100;

              return (
                <div key={method}>
                  <div className="flex items-center justify-between text-[11px] text-slate-500">
                    <span>{method}</span>
                    <strong className="text-slate-800">
                      {formatCurrency(amount)}
                    </strong>
                  </div>

                  <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-slate-100">
                    <div
                      className="h-full rounded-full bg-blue-600"
                      style={{ width: `${percentage}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        <section className={panelClass}>
          <PanelHeading
            title="Payment Summary"
            subtitle="Current transaction status overview."
          />

          <div className={panelBody}>
            <div className="border-t border-slate-200">
              {summaryDots.map((row) => (
                <div
                  key={row.label}
                  className="flex items-center justify-between border-b border-slate-100 py-[13px] text-[11px] text-slate-500"
                >
                  <div className="flex items-center gap-2">
                    <span className={`size-[9px] rounded-full ${row.dot}`} />
                    {row.label}
                  </div>
                  <strong className="text-slate-800">{stats[row.key]}</strong>
                </div>
              ))}
            </div>

            <div className="mt-3">
              <TotalBox
                rows={[
                  [
                    "Total Recorded Transactions",
                    transactions.length,
                    { strong: true },
                  ],
                ]}
              />
            </div>
          </div>
        </section>
      </div>

      {/* TRANSACTIONS */}

      <section className={panelClass}>
        <PanelHeading
          title="Transaction History"
          subtitle="View platform subscription payment records."
          badge={`${filteredTransactions.length} records`}
        />

        <div className={toolbarClass}>
          <SearchBox
            value={search}
            onChange={setSearch}
            placeholder="Search shop, owner, ID or reference..."
            width={300}
          />

          <select
            value={statusFilter}
            onChange={(event) => setStatusFilter(event.target.value)}
            className={selectClass}
          >
            <option value="All">All Status</option>
            {statuses.map((status) => (
              <option key={status} value={status}>
                {status}
              </option>
            ))}
          </select>

          <select
            value={methodFilter}
            onChange={(event) => setMethodFilter(event.target.value)}
            className={selectClass}
          >
            <option value="All">All Methods</option>
            {paymentMethods.map((method) => (
              <option key={method} value={method}>
                {method}
              </option>
            ))}
          </select>

          <select
            value={dateFilter}
            onChange={(event) => setDateFilter(event.target.value)}
            className={selectClass}
          >
            <option value="All">All Dates</option>
            <option value="This Month">This Month</option>
            <option value="This Year">This Year</option>
          </select>
        </div>

        <TableWrap minWidth={900} headings={tableHeadings}>
          {filteredTransactions.length > 0 ? (
            filteredTransactions.map((item) => (
              <tr key={item.id} className={rowClass}>
                <td className={`${tdClass} font-semibold text-blue-600`}>
                  {item.id}
                </td>

                <td className={tdClass}>
                  <strong className="block text-xs text-slate-800">
                    {item.shop}
                  </strong>
                  <span className="text-[11px] text-slate-500">
                    {item.owner}
                  </span>
                </td>

                <td className={tdClass}>
                  <StatusBadge tone={planTone[item.plan] || "slate"}>
                    {item.plan}
                  </StatusBadge>
                </td>

                <td className={`${tdClass} font-bold text-slate-800`}>
                  {formatCurrency(item.amount)}
                </td>

                <td className={`${tdClass} text-slate-600`}>{item.method}</td>

                <td className={`${tdClass} text-slate-600`}>
                  {formatDate(item.date)}
                </td>

                <td className={tdClass}>
                  <StatusBadge tone={statusTone[item.status] || "slate"}>
                    {item.status}
                  </StatusBadge>
                </td>

                <td className={tdClass}>
                  <button
                    type="button"
                    className={iconButtonHover}
                    title="View transaction"
                    onClick={() => setSelectedTransaction(item)}
                  >
                    <Eye size={15} />
                  </button>
                </td>
              </tr>
            ))
          ) : (
            <tr>
              <td
                colSpan={tableHeadings.length}
                className="px-[15px] py-10 text-center text-xs text-slate-400"
              >
                No transactions found.
              </td>
            </tr>
          )}
        </TableWrap>
      </section>

      {/* DETAILS MODAL */}

      {selectedTransaction && (
        <Modal
          title="Transaction Details"
          subtitle={selectedTransaction.id}
          size="lg"
          onClose={() => setSelectedTransaction(null)}
        >
          <div className="grid grid-cols-1 gap-x-5 border-t border-slate-200 min-[481px]:grid-cols-2">
            {detailRows.map(([label, value]) => (
              <div
                key={label}
                className="flex flex-col gap-1.5 border-b border-slate-200 py-[13px]"
              >
                <span className="text-[11px] text-slate-500">{label}</span>
                <strong className="text-[13px] font-semibold [overflow-wrap:anywhere] text-slate-800">
                  {value}
                </strong>
              </div>
            ))}
          </div>

          <div className="mt-5 flex flex-col-reverse gap-2.5 min-[481px]:flex-row min-[481px]:justify-end">
            <button
              type="button"
              className={`${btnSecondary} w-full min-[481px]:w-auto`}
              onClick={() => setSelectedTransaction(null)}
            >
              Close
            </button>

            {selectedTransaction.status === "Pending" && (
              <>
                <button
                  type="button"
                  className={`${btnDanger} w-full min-[481px]:w-auto`}
                  onClick={() =>
                    updateTransactionStatus(selectedTransaction.id, "Failed")
                  }
                >
                  Mark Failed
                </button>

                <button
                  type="button"
                  className={`${btnPrimary} w-full min-[481px]:w-auto`}
                  onClick={() =>
                    updateTransactionStatus(selectedTransaction.id, "Successful")
                  }
                >
                  Mark Successful
                </button>
              </>
            )}
          </div>
        </Modal>
      )}
    </div>
  );
}