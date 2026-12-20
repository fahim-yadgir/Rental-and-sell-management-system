import { useMemo, useState } from "react";
import {
  Plus,
  Search,
  Download,
  Eye,
  ShoppingBag,
  IndianRupee,
  Clock,
  FileText,
} from "lucide-react";

import {
  btnPrimary,
  btnSecondary,
  formInput,
} from "../../components/ui/classes";
import Modal from "../../components/ui/Modal";
import FormGroup from "../../components/ui/FormGroup";

const initialPurchases = [
  {
    id: "PUR-2026-001",
    supplier: "Tech Distributors",
    phone: "9876543210",
    date: "2026-12-20",
    items: 5,
    subtotal: 25000,
    tax: 4500,
    discount: 500,
    total: 29000,
    paid: 29000,
    status: "Paid",
  },
  {
    id: "PUR-2026-002",
    supplier: "Electro Wholesale",
    phone: "9876543211",
    date: "2026-12-19",
    items: 3,
    subtotal: 18000,
    tax: 3240,
    discount: 240,
    total: 21000,
    paid: 10000,
    status: "Partial",
  },
  {
    id: "PUR-2026-003",
    supplier: "Furniture Suppliers",
    phone: "9876543212",
    date: "2026-12-18",
    items: 8,
    subtotal: 32000,
    tax: 5760,
    discount: 760,
    total: 37000,
    paid: 0,
    status: "Pending",
  },
  {
    id: "PUR-2026-004",
    supplier: "Camera World",
    phone: "9876543213",
    date: "2026-12-16",
    items: 2,
    subtotal: 15000,
    tax: 2700,
    discount: 700,
    total: 17000,
    paid: 17000,
    status: "Paid",
  },
];

const filters = ["All", "Paid", "Partial", "Pending"];

const money = (amount) =>
  `₹${Number(amount).toLocaleString("en-IN")}`;

const emptyPurchase = () => ({
  supplier: "",
  phone: "",
  date: new Date().toISOString().slice(0, 10),
  items: 1,
  subtotal: "",
  tax: "0",
  discount: "0",
  paid: "0",
});

/* ---------- Tailwind class constants ---------- */

const summaryTones = {
  blue: "bg-blue-50 text-blue-600",
  green: "bg-green-50 text-green-600",
  red: "bg-red-50 text-red-600",
};

const statusStyles = {
  paid: "bg-green-100 text-green-700",
  partial: "bg-amber-100 text-amber-700",
  pending: "bg-red-100 text-red-600",
};

const tableHeadings = [
  "Purchase ID",
  "Supplier",
  "Date",
  "Items",
  "Total Amount",
  "Paid",
  "Balance",
  "Status",
  "Action",
];

const thClass =
  "border-b border-slate-200 p-3.5 text-[10px] font-semibold tracking-[0.35px] whitespace-nowrap text-slate-500 uppercase";

// No text colour here on purpose: each cell sets its own.
const tdClass =
  "border-b border-slate-100 px-3.5 py-[15px] text-xs whitespace-nowrap";

/* ---------- Small presentational helper ---------- */

function SummaryCard({ icon: Icon, tone, label, value, hint }) {
  return (
    <div className="flex min-w-0 flex-col items-start gap-2.5 rounded-[10px] border border-slate-200 bg-white px-3 py-3.5 min-[701px]:flex-row min-[701px]:items-center min-[701px]:gap-[15px] min-[701px]:p-5">
      <div
        className={`flex size-[43px] shrink-0 items-center justify-center rounded-[9px] ${summaryTones[tone]}`}
      >
        <Icon size={20} />
      </div>

      <div>
        <span className="mb-[5px] block text-[10px] font-medium text-slate-500 min-[701px]:text-xs">
          {label}
        </span>
        <h3 className="text-base font-bold text-slate-800 min-[701px]:text-[21px]">
          {value}
        </h3>
        <small className="mt-[5px] block text-[9px] text-slate-400 min-[701px]:text-[11px]">
          {hint}
        </small>
      </div>
    </div>
  );
}

export default function Purchases() {
  const [purchases, setPurchases] = useState(initialPurchases);
  const [activeFilter, setActiveFilter] = useState("All");
  const [search, setSearch] = useState("");
  const [selectedPurchase, setSelectedPurchase] = useState(null);
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [newPurchase, setNewPurchase] = useState(emptyPurchase);

  const setField = (field) => (event) =>
    setNewPurchase((current) => ({
      ...current,
      [field]: event.target.value,
    }));

  const filteredPurchases = useMemo(() => {
    return purchases.filter((purchase) => {
      const matchesFilter =
        activeFilter === "All" || purchase.status === activeFilter;

      const query = search.toLowerCase();

      const matchesSearch =
        purchase.id.toLowerCase().includes(query) ||
        purchase.supplier.toLowerCase().includes(query) ||
        purchase.phone.includes(query);

      return matchesFilter && matchesSearch;
    });
  }, [purchases, activeFilter, search]);

  const totalPurchase = purchases.reduce(
    (sum, purchase) => sum + purchase.total,
    0
  );

  const totalPaid = purchases.reduce(
    (sum, purchase) => sum + purchase.paid,
    0
  );

  const totalPending = totalPurchase - totalPaid;

  const paidCount = purchases.filter(
    (purchase) => purchase.status === "Paid"
  ).length;

  const formTotal = Math.max(
    0,
    Number(newPurchase.subtotal || 0) +
      Number(newPurchase.tax || 0) -
      Number(newPurchase.discount || 0)
  );

  const handleCreatePurchase = (event) => {
    event.preventDefault();

    const subtotal = Number(newPurchase.subtotal);
    const tax = Number(newPurchase.tax || 0);
    const discount = Number(newPurchase.discount || 0);
    const paid = Number(newPurchase.paid || 0);
    const items = Number(newPurchase.items);

    if (
      !newPurchase.supplier.trim() ||
      !Number.isFinite(subtotal) ||
      subtotal <= 0 ||
      !Number.isFinite(tax) ||
      tax < 0 ||
      !Number.isFinite(discount) ||
      discount < 0 ||
      !Number.isFinite(paid) ||
      !Number.isFinite(items) ||
      items < 1
    ) {
      return;
    }

    const total = subtotal + tax - discount;

    if (total <= 0 || paid < 0 || paid > total) {
      return;
    }

    const status =
      paid === 0 ? "Pending" : paid === total ? "Paid" : "Partial";

    const purchase = {
      id: `PUR-${Date.now()}`,
      supplier: newPurchase.supplier.trim(),
      phone: newPurchase.phone.trim(),
      date: newPurchase.date,
      items,
      subtotal,
      tax,
      discount,
      total,
      paid,
      status,
    };

    setPurchases((previous) => [purchase, ...previous]);
    setShowCreateModal(false);
    setNewPurchase(emptyPurchase());
  };

  const exportCSV = () => {
    const headers = [
      "Purchase ID",
      "Supplier",
      "Phone",
      "Date",
      "Items",
      "Subtotal",
      "Tax",
      "Discount",
      "Total",
      "Paid",
      "Balance",
      "Status",
    ];

    const rows = filteredPurchases.map((purchase) => [
      purchase.id,
      purchase.supplier,
      purchase.phone,
      purchase.date,
      purchase.items,
      purchase.subtotal,
      purchase.tax,
      purchase.discount,
      purchase.total,
      purchase.paid,
      purchase.total - purchase.paid,
      purchase.status,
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
    link.download = "purchase-report.csv";
    link.click();

    URL.revokeObjectURL(url);
  };

  return (
    <div className="flex w-full min-w-0 flex-col gap-4 text-slate-800 min-[701px]:gap-[22px]">
      {/* HEADER */}

      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-[21px] font-bold text-slate-800 min-[701px]:text-[25px]">
            Purchase Management
          </h2>
          <p className="mt-1.5 text-[13px] text-slate-500">
            Manage supplier purchases, costs and payments.
          </p>
        </div>

        <button
          className={`${btnPrimary} w-full min-[701px]:w-auto`}
          onClick={() => setShowCreateModal(true)}
        >
          <Plus size={17} />
          Add Purchase
        </button>
      </div>

      {/* SUMMARY CARDS */}

      <div className="grid grid-cols-2 gap-2.5 min-[701px]:gap-4 min-[1101px]:grid-cols-4">
        <SummaryCard
          icon={ShoppingBag}
          tone="blue"
          label="Total Purchases"
          value={money(totalPurchase)}
          hint={`${purchases.length} purchase records`}
        />
        <SummaryCard
          icon={IndianRupee}
          tone="green"
          label="Amount Paid"
          value={money(totalPaid)}
          hint={`${paidCount} fully paid purchases`}
        />
        <SummaryCard
          icon={Clock}
          tone="red"
          label="Pending Payments"
          value={money(totalPending)}
          hint="Outstanding supplier balance"
        />
        <SummaryCard
          icon={FileText}
          tone="blue"
          label="Total Records"
          value={purchases.length}
          hint="Purchase transactions"
        />
      </div>

      {/* PURCHASE TABLE */}

      <section className="overflow-hidden rounded-[10px] border border-slate-200 bg-white">
        <div className="flex flex-col items-start justify-between gap-[15px] p-[17px] min-[701px]:flex-row min-[701px]:items-center min-[701px]:p-5">
          <div>
            <h3 className="text-base font-semibold text-slate-800">
              All Purchases
            </h3>
            <p className="mt-[5px] text-xs text-slate-500">
              View and manage your supplier purchase records.
            </p>
          </div>

          <button
            className={`${btnSecondary} w-full min-[701px]:w-auto`}
            onClick={exportCSV}
          >
            <Download size={16} />
            Export CSV
          </button>
        </div>

        {/* FILTERS */}

        <div className="flex flex-col items-stretch justify-between gap-[15px] border-y border-slate-200 bg-slate-50 p-[13px] min-[701px]:flex-row min-[701px]:flex-wrap min-[701px]:items-center min-[701px]:px-5 min-[701px]:py-3.5">
          <div className="flex h-10 w-full max-w-full items-center gap-[9px] rounded-[7px] border border-slate-200 bg-white px-[11px] text-slate-400 focus-within:border-blue-600 focus-within:shadow-[0_0_0_3px_rgba(37,99,235,0.08)] min-[701px]:w-[270px]">
            <Search size={17} />

            <input
              type="search"
              placeholder="Search purchase or supplier..."
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              className="w-full min-w-0 border-0 bg-transparent p-0 text-xs text-slate-800 outline-none placeholder:text-slate-400"
            />
          </div>

          <div className="flex items-center gap-[5px] overflow-x-auto pb-[3px] min-[701px]:flex-wrap min-[701px]:overflow-visible min-[701px]:pb-0">
            {filters.map((filter) => (
              <button
                key={filter}
                className={`shrink-0 cursor-pointer rounded-md border px-3 py-2 text-[11px] font-semibold transition duration-200 ${
                  activeFilter === filter
                    ? "border-blue-600 bg-blue-600 text-white"
                    : "border-slate-200 bg-white text-slate-500 hover:border-blue-200 hover:bg-blue-50 hover:text-blue-600"
                }`}
                onClick={() => setActiveFilter(filter)}
              >
                {filter}
              </button>
            ))}
          </div>
        </div>

        {/* TABLE */}

        <div className="w-full overflow-x-auto">
          <table className="w-full min-w-[950px] border-collapse text-left">
            <thead className="bg-slate-50">
              <tr>
                {tableHeadings.map((heading) => (
                  <th key={heading} className={thClass}>
                    {heading}
                  </th>
                ))}
              </tr>
            </thead>

            <tbody>
              {filteredPurchases.length > 0 ? (
                filteredPurchases.map((purchase) => (
                  <tr
                    key={purchase.id}
                    className="hover:bg-slate-50 [&:last-child>td]:border-b-0"
                  >
                    <td className={`${tdClass} font-bold text-blue-600`}>
                      {purchase.id}
                    </td>

                    <td className={`${tdClass} font-semibold text-slate-800`}>
                      {purchase.supplier}
                    </td>

                    <td className={`${tdClass} text-slate-600`}>
                      {new Date(
                        `${purchase.date}T00:00:00`
                      ).toLocaleDateString("en-IN")}
                    </td>

                    <td className={`${tdClass} text-slate-600`}>
                      {purchase.items}
                    </td>

                    <td className={`${tdClass} font-bold text-slate-800`}>
                      {money(purchase.total)}
                    </td>

                    <td className={`${tdClass} text-slate-600`}>
                      {money(purchase.paid)}
                    </td>

                    <td className={`${tdClass} font-semibold text-red-600`}>
                      {money(purchase.total - purchase.paid)}
                    </td>

                    <td className={`${tdClass} text-slate-600`}>
                      <span
                        className={`inline-flex items-center rounded-[5px] px-[9px] py-[5px] text-[10px] font-semibold ${
                          statusStyles[purchase.status.toLowerCase()] || ""
                        }`}
                      >
                        {purchase.status}
                      </span>
                    </td>

                    <td className={`${tdClass} text-slate-600`}>
                      <button
                        className="flex size-8 cursor-pointer items-center justify-center rounded-md border-0 bg-blue-50 text-blue-600 transition duration-200 hover:bg-blue-600 hover:text-white"
                        title="View purchase"
                        onClick={() => setSelectedPurchase(purchase)}
                      >
                        <Eye size={16} />
                      </button>
                    </td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td
                    colSpan="9"
                    className="px-[15px] py-10 text-center text-xs text-slate-400"
                  >
                    No purchase records found.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        <div className="border-t border-slate-200 p-[13px] text-[11px] text-slate-500 min-[701px]:px-5 min-[701px]:py-3.5">
          Showing {filteredPurchases.length} of {purchases.length} purchases
        </div>
      </section>

      {/* VIEW PURCHASE MODAL */}

      {selectedPurchase && (
        <Modal
          title="Purchase Details"
          subtitle={selectedPurchase.id}
          onClose={() => setSelectedPurchase(null)}
        >
          <div className="grid grid-cols-1 gap-x-5 border-t border-slate-200 min-[481px]:grid-cols-2">
            {[
              ["Supplier", selectedPurchase.supplier],
              ["Phone", selectedPurchase.phone || "Not provided"],
              ["Purchase date", selectedPurchase.date],
              ["Number of items", selectedPurchase.items],
              ["Subtotal", money(selectedPurchase.subtotal)],
              ["Tax", money(selectedPurchase.tax)],
              ["Discount", money(selectedPurchase.discount)],
              ["Total amount", money(selectedPurchase.total)],
              ["Amount paid", money(selectedPurchase.paid)],
              [
                "Balance",
                money(selectedPurchase.total - selectedPurchase.paid),
              ],
              ["Payment status", selectedPurchase.status],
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
            className={`${btnPrimary} mt-5 w-full`}
            onClick={() => setSelectedPurchase(null)}
          >
            Close Details
          </button>
        </Modal>
      )}

      {/* CREATE PURCHASE MODAL */}

      {showCreateModal && (
        <Modal
          title="Add New Purchase"
          subtitle="Enter supplier and purchase information."
          size="lg"
          onClose={() => setShowCreateModal(false)}
        >
          <form
            className="grid grid-cols-1 gap-4 min-[481px]:grid-cols-2"
            onSubmit={handleCreatePurchase}
          >
            <FormGroup label="Supplier Name *">
              <input
                required
                value={newPurchase.supplier}
                onChange={setField("supplier")}
                placeholder="Enter supplier name"
                className={formInput}
              />
            </FormGroup>

            <FormGroup label="Supplier Phone">
              <input
                value={newPurchase.phone}
                onChange={setField("phone")}
                placeholder="Enter phone number"
                className={formInput}
              />
            </FormGroup>

            <FormGroup label="Purchase Date *">
              <input
                required
                type="date"
                value={newPurchase.date}
                onChange={setField("date")}
                className={formInput}
              />
            </FormGroup>

            <FormGroup label="Number of Items *">
              <input
                required
                type="number"
                min="1"
                value={newPurchase.items}
                onChange={setField("items")}
                className={formInput}
              />
            </FormGroup>

            <FormGroup label="Subtotal (₹) *">
              <input
                required
                type="number"
                min="0.01"
                step="0.01"
                value={newPurchase.subtotal}
                onChange={setField("subtotal")}
                placeholder="Enter subtotal"
                className={formInput}
              />
            </FormGroup>

            <FormGroup label="Tax (₹)">
              <input
                type="number"
                min="0"
                step="0.01"
                value={newPurchase.tax}
                onChange={setField("tax")}
                className={formInput}
              />
            </FormGroup>

            <FormGroup label="Discount (₹)">
              <input
                type="number"
                min="0"
                step="0.01"
                value={newPurchase.discount}
                onChange={setField("discount")}
                className={formInput}
              />
            </FormGroup>

            <FormGroup label="Amount Paid (₹)">
              <input
                type="number"
                min="0"
                step="0.01"
                value={newPurchase.paid}
                onChange={setField("paid")}
                className={formInput}
              />
            </FormGroup>

            <div className="col-span-full flex items-center justify-between gap-[15px] rounded-lg border border-blue-100 bg-blue-50 p-[15px]">
              <span className="text-xs font-semibold text-slate-600">
                Purchase Total
              </span>
              <strong className="text-[19px] font-bold text-blue-600">
                {money(formTotal)}
              </strong>
            </div>

            <div className="col-span-full flex flex-col-reverse gap-2.5 border-t border-slate-200 pt-3 min-[481px]:flex-row min-[481px]:justify-end">
              <button
                type="button"
                className={`${btnSecondary} w-full min-[481px]:w-auto`}
                onClick={() => setShowCreateModal(false)}
              >
                Cancel
              </button>

              <button
                type="submit"
                className={`${btnPrimary} w-full min-[481px]:w-auto`}
              >
                Save Purchase
              </button>
            </div>
          </form>
        </Modal>
      )}
    </div>
  );
}