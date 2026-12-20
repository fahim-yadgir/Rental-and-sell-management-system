import { useMemo, useState } from "react";
import {
  Plus,
  Download,
  Eye,
  ShoppingCart,
  IndianRupee,
  Clock,
  FileText,
  X,
} from "lucide-react";

import {
  btnPrimary,
  btnSecondary,
  formInput,
} from "../../components/ui/classes";

import {
  PageHeader,
  SummaryGrid,
  SummaryCard,
  PanelHeading,
  SearchBox,
  FilterTabs,
  TableWrap,
  StatusBadge,
  FormActions,
  pageStack,
  panelClass,
  toolbarClass,
  footerClass,
  rowClass,
  tdClass,
  iconButtonHover,
} from "../../components/ui/common";

const initialSales = [
  {
    id: "INV-2026-001",
    customer: "Rahul Sharma",
    phone: "9876543210",
    date: "2026-12-20",
    items: 3,
    total: 12500,
    paid: 12500,
    status: "Paid",
  },
  {
    id: "INV-2026-002",
    customer: "Priya Deshmukh",
    phone: "9876543211",
    date: "2026-12-19",
    items: 2,
    total: 5400,
    paid: 2000,
    status: "Partial",
  },
  {
    id: "INV-2026-003",
    customer: "Amit Enterprises",
    phone: "9876543212",
    date: "2026-12-18",
    items: 5,
    total: 28000,
    paid: 0,
    status: "Pending",
  },
  {
    id: "INV-2026-004",
    customer: "Rohit Kumar",
    phone: "9876543213",
    date: "2026-12-17",
    items: 1,
    total: 3500,
    paid: 3500,
    status: "Paid",
  },
  {
    id: "INV-2026-005",
    customer: "Creative Events",
    phone: "9876543214",
    date: "2026-12-16",
    items: 4,
    total: 18000,
    paid: 0,
    status: "Cancelled",
  },
];

const filters = ["All", "Paid", "Partial", "Pending", "Cancelled"];

// Maps a sale status to a StatusBadge tone from common.jsx
const statusTone = {
  Paid: "green",
  Partial: "amber",
  Pending: "red",
  Cancelled: "slate",
};

const tableHeadings = [
  "Invoice ID",
  "Customer",
  "Date",
  "Items",
  "Total Amount",
  "Paid",
  "Balance",
  "Status",
  "Action",
];

const money = (amount) => `₹${Number(amount).toLocaleString("en-IN")}`;

const emptySale = () => ({
  customer: "",
  phone: "",
  items: 1,
  total: "",
  paid: "",
  date: new Date().toISOString().slice(0, 10),
});

/* ---------- Local helpers (not in common.jsx) ---------- */

function Modal({ title, subtitle, onClose, children }) {
  return (
    <div
      className="fixed inset-0 z-[1000] flex items-center justify-center bg-slate-900/50 p-5 backdrop-blur-[3px]"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div className="animate-modal-enter max-h-[90vh] w-full max-w-[520px] overflow-y-auto rounded-xl border border-slate-200 bg-white p-[18px] shadow-[0_15px_50px_rgba(15,23,42,0.16)] min-[481px]:p-6">
        <div className="mb-[22px] flex items-start justify-between gap-[15px]">
          <div>
            <h3 className="text-[19px] font-bold text-slate-800">{title}</h3>
            <p className="mt-[5px] text-xs text-slate-500">{subtitle}</p>
          </div>

          <button
            type="button"
            className="flex size-[34px] shrink-0 cursor-pointer items-center justify-center rounded-[7px] border-0 bg-slate-100 text-slate-500 hover:bg-slate-200 hover:text-slate-800"
            onClick={onClose}
          >
            <X size={19} />
          </button>
        </div>

        {children}
      </div>
    </div>
  );
}

function FormGroup({ label, children }) {
  return (
    <label className="flex min-w-0 flex-col gap-[7px]">
      <span className="text-[11px] font-semibold text-slate-700">{label}</span>
      {children}
    </label>
  );
}

/* ---------- Page ---------- */

export default function Sales() {
  const [sales, setSales] = useState(initialSales);
  const [activeFilter, setActiveFilter] = useState("All");
  const [search, setSearch] = useState("");
  const [selectedSale, setSelectedSale] = useState(null);
  const [showCreateModal, setShowCreateModal] = useState(false);

  const [newSale, setNewSale] = useState(emptySale);

  const setField = (field) => (event) =>
    setNewSale((current) => ({ ...current, [field]: event.target.value }));

  const filteredSales = useMemo(() => {
    return sales.filter((sale) => {
      const matchesFilter =
        activeFilter === "All" || sale.status === activeFilter;

      const query = search.toLowerCase();

      const matchesSearch =
        sale.id.toLowerCase().includes(query) ||
        sale.customer.toLowerCase().includes(query) ||
        sale.phone.includes(query);

      return matchesFilter && matchesSearch;
    });
  }, [sales, activeFilter, search]);

  const totalSales = sales
    .filter((sale) => sale.status !== "Cancelled")
    .reduce((sum, sale) => sum + sale.total, 0);

  const totalCollected = sales.reduce(
    (sum, sale) => (sale.status === "Cancelled" ? sum : sum + sale.paid),
    0
  );

  const totalPending = totalSales - totalCollected;

  const paidCount = sales.filter((sale) => sale.status === "Paid").length;

  const handleCreateSale = (event) => {
    event.preventDefault();

    const total = Number(newSale.total);
    const paid = Number(newSale.paid || 0);

    if (
      !newSale.customer.trim() ||
      !Number.isFinite(total) ||
      total <= 0 ||
      !Number.isFinite(paid) ||
      paid < 0 ||
      paid > total
    ) {
      return;
    }

    const status =
      paid === 0 ? "Pending" : paid === total ? "Paid" : "Partial";

    const sale = {
      id: `INV-${Date.now()}`,
      customer: newSale.customer.trim(),
      phone: newSale.phone.trim(),
      date: newSale.date,
      items: Math.max(1, Number(newSale.items) || 1),
      total,
      paid,
      status,
    };

    setSales((previous) => [sale, ...previous]);
    setShowCreateModal(false);
    setNewSale(emptySale());
  };

  const exportCSV = () => {
    const headers = [
      "Invoice ID",
      "Customer",
      "Phone",
      "Date",
      "Items",
      "Total",
      "Paid",
      "Balance",
      "Status",
    ];

    const rows = filteredSales.map((sale) => [
      sale.id,
      sale.customer,
      sale.phone,
      sale.date,
      sale.items,
      sale.total,
      sale.paid,
      sale.total - sale.paid,
      sale.status,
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
    link.download = "sales-report.csv";
    link.click();

    URL.revokeObjectURL(url);
  };

  return (
    <div className={pageStack}>
      {/* HEADER */}

      <PageHeader
        title="Sales Management"
        subtitle="Manage your sales, invoices and customer payments."
      >
        <button
          type="button"
          className={btnPrimary}
          onClick={() => setShowCreateModal(true)}
        >
          <Plus size={17} />
          Create New Sale
        </button>
      </PageHeader>

      {/* SUMMARY CARDS */}

      <SummaryGrid>
        <SummaryCard
          icon={ShoppingCart}
          tone="blue"
          label="Total Sales"
          value={money(totalSales)}
          hint={`${sales.length} transactions`}
        />
        <SummaryCard
          icon={IndianRupee}
          tone="green"
          label="Amount Collected"
          value={money(totalCollected)}
          hint={`${paidCount} fully paid invoices`}
        />
        <SummaryCard
          icon={Clock}
          tone="red"
          label="Pending Amount"
          value={money(totalPending)}
          hint="Outstanding balance"
        />
        <SummaryCard
          icon={FileText}
          tone="blue"
          label="Total Invoices"
          value={sales.length}
          hint="Including cancelled invoices"
        />
      </SummaryGrid>

      {/* SALES TABLE */}

      <section className={panelClass}>
        <PanelHeading
          title="All Sales"
          subtitle="View and manage your sales transactions."
        >
          <button
            type="button"
            className={`${btnSecondary} w-full min-[701px]:w-auto`}
            onClick={exportCSV}
          >
            <Download size={16} />
            Export CSV
          </button>
        </PanelHeading>

        {/* FILTERS */}

        <div className={toolbarClass}>
          <SearchBox
            value={search}
            onChange={setSearch}
            placeholder="Search invoice or customer..."
            width={270}
          />

          <FilterTabs
            items={filters}
            value={activeFilter}
            onChange={setActiveFilter}
          />
        </div>

        {/* TABLE */}

        <TableWrap minWidth={950} headings={tableHeadings}>
          {filteredSales.length > 0 ? (
            filteredSales.map((sale) => (
              <tr key={sale.id} className={rowClass}>
                <td className={`${tdClass} font-semibold text-blue-600`}>
                  {sale.id}
                </td>

                <td className={`${tdClass} font-semibold text-slate-800`}>
                  {sale.customer}
                </td>

                <td className={`${tdClass} text-slate-600`}>
                  {new Date(`${sale.date}T00:00:00`).toLocaleDateString(
                    "en-IN"
                  )}
                </td>

                <td className={`${tdClass} text-slate-600`}>{sale.items}</td>

                <td className={`${tdClass} font-bold text-slate-800`}>
                  {money(sale.total)}
                </td>

                <td className={`${tdClass} text-slate-600`}>
                  {money(sale.paid)}
                </td>

                <td className={`${tdClass} font-semibold text-red-600`}>
                  {money(sale.total - sale.paid)}
                </td>

                <td className={`${tdClass} text-slate-600`}>
                  <StatusBadge tone={statusTone[sale.status] || "slate"}>
                    {sale.status}
                  </StatusBadge>
                </td>

                <td className={`${tdClass} text-slate-600`}>
                  <button
                    type="button"
                    className={iconButtonHover}
                    title="View sale"
                    onClick={() => setSelectedSale(sale)}
                  >
                    <Eye size={16} />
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
                No sales transactions found.
              </td>
            </tr>
          )}
        </TableWrap>

        <div className={footerClass}>
          Showing {filteredSales.length} of {sales.length} transactions
        </div>
      </section>

      {/* VIEW SALE MODAL */}

      {selectedSale && (
        <Modal
          title="Sale Details"
          subtitle={selectedSale.id}
          onClose={() => setSelectedSale(null)}
        >
          <div className="grid grid-cols-1 gap-x-5 border-t border-slate-200 min-[481px]:grid-cols-2">
            {[
              ["Customer", selectedSale.customer],
              ["Phone", selectedSale.phone || "Not provided"],
              ["Date", selectedSale.date],
              ["Number of items", selectedSale.items],
              ["Total amount", money(selectedSale.total)],
              ["Amount paid", money(selectedSale.paid)],
              ["Balance", money(selectedSale.total - selectedSale.paid)],
              ["Payment status", selectedSale.status],
            ].map(([label, value]) => (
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

          <button
            type="button"
            className={`${btnPrimary} mt-5 w-full`}
            onClick={() => setSelectedSale(null)}
          >
            Close Details
          </button>
        </Modal>
      )}

      {/* CREATE SALE MODAL */}

      {showCreateModal && (
        <Modal
          title="Create New Sale"
          subtitle="Enter basic sales transaction details."
          onClose={() => setShowCreateModal(false)}
        >
          <form
            className="grid grid-cols-1 gap-4 min-[481px]:grid-cols-2"
            onSubmit={handleCreateSale}
          >
            <FormGroup label="Customer Name *">
              <input
                required
                value={newSale.customer}
                onChange={setField("customer")}
                placeholder="Enter customer name"
                className={formInput}
              />
            </FormGroup>

            <FormGroup label="Phone Number">
              <input
                value={newSale.phone}
                onChange={setField("phone")}
                placeholder="Enter phone number"
                className={formInput}
              />
            </FormGroup>

            <FormGroup label="Invoice Date *">
              <input
                required
                type="date"
                value={newSale.date}
                onChange={setField("date")}
                className={formInput}
              />
            </FormGroup>

            <FormGroup label="Number of Items *">
              <input
                required
                type="number"
                min="1"
                value={newSale.items}
                onChange={setField("items")}
                className={formInput}
              />
            </FormGroup>

            <FormGroup label="Total Amount (₹) *">
              <input
                required
                type="number"
                min="0.01"
                step="0.01"
                value={newSale.total}
                onChange={setField("total")}
                placeholder="Enter total amount"
                className={formInput}
              />
            </FormGroup>

            <FormGroup label="Amount Paid (₹)">
              <input
                type="number"
                min="0"
                step="0.01"
                value={newSale.paid}
                onChange={setField("paid")}
                placeholder="Enter amount received"
                className={formInput}
              />
            </FormGroup>

            <FormActions
              onCancel={() => setShowCreateModal(false)}
              submitLabel="Create Sale"
            />
          </form>
        </Modal>
      )}
    </div>
  );
}