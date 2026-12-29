import { round2 } from "../../utils/format";
import { askConfirm } from "../../components/ui/Confirm";
import SharePrompt from "../../components/ui/SharePrompt";
import { purchaseMessage } from "../../data/messages";
import WhatsAppButton from "../../components/ui/WhatsAppButton";
import { useEffect, useMemo, useState } from "react";
import DateFilter, { emptyDateFilter, inDateRange } from "../../components/ui/DateFilter";
import PaymentMethodFilter from "../../components/ui/PaymentMethodFilter";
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
import { useStored } from "../../data/store";
import NewProductModal from "../../components/ui/NewProductModal";
import { initialPurchases, initialProducts, initialSuppliers, initialPayments, initialRentals } from "../../data/sampleData";
import { useAddPayment, useAddContact, rentedUnits } from "../../data/shop";
import { useServerPurchases, PAGE_SIZE } from "../../data/serverPurchases";

const filters = ["All", "Paid", "Partial", "Pending", "Cancelled"];

const money = (amount) =>
  `₹${Number(amount).toLocaleString("en-IN")}`;

const emptyPurchase = () => ({
  supplier: "",
  phone: "",
  date: new Date().toLocaleDateString("en-CA"),
  lines: [{ productId: "", quantity: 1, cost: "" }],
  tax: "0",
  discount: "0",
  paid: "0",
  method: "Cash",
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
  cancelled: "bg-slate-100 text-slate-500",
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

const paymentMethods = ["Cash", "Online", "UPI", "Card", "Bank Transfer", "Credit Card", "Debit Card", "Cheque", "Cash + Online", "Other"];

// The chosen dates as YYYY-MM-DD, for the server
const dayRange = ({ range, from, to }) => {
  const day = (daysAgo = 0) => new Date(Date.now() - daysAgo * 86_400_000).toLocaleDateString("en-CA");
  const [start, end] = {
    today: [day(), day()], week: [day(6), day()], month: [`${day().slice(0, 7)}-01`, day()], custom: [from, to],
  }[range] ?? [];
  return { from: start, to: end };
};

export default function Purchases() {
  const addSupplier = useAddContact("suppliers");
  const addPayment = useAddPayment();
  const [localPurchases, setPurchases] = useStored("purchases", initialPurchases);
  // Same key as the Products page, so stock stays in step
  const [localProducts, setProducts] = useStored("products", initialProducts, "rent-sell-products-v1");
  const [localSuppliers] = useStored("suppliers", initialSuppliers);
  // Signed-in owners keep purchases on the backend
  const [loadError, setLoadError] = useState("");
  const [activeFilter, setActiveFilter] = useState("All");
  const [search, setSearch] = useState("");
  const [dateFilter, setDateFilter] = useState(emptyDateFilter);
  const [page, setPage] = useState(0);
  const server = useServerPurchases(setLoadError, { search, status: activeFilter.toLowerCase(), page, ...dayRange(dateFilter) });
  const purchases = server.active ? server.purchases : localPurchases;
  const products = server.active ? server.products : localProducts;
  const suppliers = server.active ? server.suppliers : localSuppliers;
  const [saving, setSaving] = useState(false);
  const [share, setShare] = useState(null);
  const [selectedPurchase, setSelectedPurchase] = useState(null);
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [newPurchase, setNewPurchase] = useState(emptyPurchase);

  const setField = (field) => (event) =>
    setNewPurchase((current) => ({
      ...current,
      [field]: event.target.value,
    }));

  const chooseSupplier = (event) => {
    const supplier = event.target.value;
    const match = suppliers.find((s) => s.name === supplier);
    setNewPurchase((current) => ({ ...current, supplier, phone: match?.phone ?? current.phone }));
  };

  const setLines = (change) =>
    setNewPurchase((current) => ({ ...current, lines: change(current.lines) }));

  const updateLine = (index, changes) =>
    setLines((lines) => lines.map((line, i) => (i === index ? { ...line, ...changes } : line)));

  const linesTotal = newPurchase.lines.reduce(
    (sum, line) => sum + Number(line.quantity || 0) * Number(line.cost || 0),
    0
  );

  const [payAmount, setPayAmount] = useState("");
  const [payMethod, setPayMethod] = useState("Cash");
  const [showNewProduct, setShowNewProduct] = useState(false);
  const [formError, setFormError] = useState("");

  // Saves the product and puts it on the first empty line, or a new one
  const addNewProduct = async (product) => {
    let id = product.id;
    if (server.active) {
      try {
        id = await server.addProduct(product);
      } catch (error) {
        setShowNewProduct(false);
        setFormError(error.message);
        return;
      }
    } else setProducts((previous) => [product, ...previous]);
    setLines((lines) => {
      const empty = lines.findIndex((l) => !l.productId);
      const line = { productId: id, quantity: 1, cost: "" };
      return empty < 0 ? [...lines, line] : lines.map((l, i) => (i === empty ? line : l));
    });
    setShowNewProduct(false);
  };

  const closeDetails = () => {
    setSelectedPurchase(null);
    setPayAmount("");
    setPayMethod("Cash");
  };

  const recordPayment = async (event) => {
    event.preventDefault();
    const amount = Number(payAmount);
    const balance = selectedPurchase.total - selectedPurchase.paid;
    if (!(amount > 0) || amount > balance + 0.005) return;

    const paid = Math.round((selectedPurchase.paid + amount) * 100) / 100;
    const updated = {
      ...selectedPurchase,
      paid,
      status: paid >= selectedPurchase.total - 0.005 ? "Paid" : "Partial",
    };

    if (!(await askConfirm(`Record payment of ₹${amount}?`))) return;

    if (server.active) {
      try {
        await server.pay(selectedPurchase, amount, payMethod);
      } catch (error) {
        window.alert(error.message);
        return;
      }
      setShare(purchaseMessage(updated, "Payment made for purchase"));
      setSelectedPurchase(updated);
      setPayAmount("");
      return;
    }

    setPurchases((previous) => previous.map((p) => (p.id === updated.id ? updated : p)));
    addPayment({
      party: updated.supplier,
      reference: updated.id,
      transactionType: "Purchase",
      type: "Supplier Payment",
      amount,
      method: payMethod,
    });
    setShare(purchaseMessage(updated, "Payment made for purchase"));
    setSelectedPurchase(updated);
    setPayAmount("");
  };

  const [localPayments, setPayments] = useStored("payments", initialPayments);
  const payments = server.active ? server.payments : localPayments;
  const [rentals] = useStored("rentals", initialRentals);

  // For a purchase entered by mistake: takes the stock and payments back out
  const removePurchase = async () => {
    const purchase = selectedPurchase;
    if (server.active) {
      if (purchase.status === "Cancelled") return;
      if (!(await askConfirm(`Cancel ${purchase.id}? Its stock is removed and any money paid is recorded as refunded.`))) return;
      try {
        await server.cancel(purchase);
      } catch (error) {
        window.alert(error.message);
        return;
      }
      closeDetails();
      return;
    }
    const today = new Date().toLocaleDateString("en-CA");
    const bought = (id) =>
      purchase.lines
        .filter((line) => line.productId === id)
        .reduce((sum, line) => sum + line.quantity, 0);

    const short = products.find(
      (p) => bought(p.id) > p.quantity - rentedUnits(rentals, p.id, today, "9999-12-31", today)
    );
    if (short) {
      window.alert(`Cannot remove: some ${short.name} from this purchase is already sold or rented.`);
      return;
    }
    if (!await askConfirm(`Remove ${purchase.id}? Its stock and payment entries will be removed.`)) return;

    // If this was the newest purchase of a product, go back to the price before it
    const has = (entry, id) => entry.lines?.some((l) => l.productId === id);
    const priceAfterRemoval = (p) => {
      if (purchases.find((x) => has(x, p.id))?.id !== purchase.id) return p.purchasePrice;
      const older = purchases.find((x) => x.id !== purchase.id && has(x, p.id));
      const fromOlder = older?.lines.filter((l) => l.productId === p.id).at(-1).cost;
      const saved = purchase.lines.find((l) => l.productId === p.id).previousPrice;
      return fromOlder ?? saved ?? p.purchasePrice;
    };

    setProducts((previous) =>
      previous.map((p) => ({ ...p, quantity: p.quantity - bought(p.id), purchasePrice: priceAfterRemoval(p) }))
    );
    setPayments((previous) => previous.filter((payment) => payment.reference !== purchase.id));
    setPurchases((previous) => previous.filter((p) => p.id !== purchase.id));
    closeDetails();
  };

  const [methodFilter, setMethodFilter] = useState("all");
  const datedPurchases = purchases.filter((purchase) => inDateRange(purchase.date, dateFilter));

  const filteredPurchases = useMemo(() => {
    return datedPurchases.filter((purchase) => {
      const matchesFilter =
        activeFilter === "All" || purchase.status === activeFilter;

      const query = search.toLowerCase();

      const matchesSearch =
        purchase.id.toLowerCase().includes(query) ||
        purchase.supplier.toLowerCase().includes(query) ||
        purchase.phone.includes(query);

      return matchesFilter && matchesSearch;
    });
  }, [purchases, activeFilter, search, dateFilter]);

  const totalPurchase = datedPurchases.reduce(
    (sum, purchase) => sum + purchase.total,
    0
  );

  const totalPaid = methodFilter === "all"
    ? datedPurchases.reduce((sum, purchase) => sum + purchase.paid, 0)
    : payments.filter((payment) => datedPurchases.some((purchase) => purchase.id === payment.reference) && payment.type === "Supplier Payment" && payment.status === "Completed" && payment.method === methodFilter)
        .reduce((sum, payment) => sum + Number(payment.amount || 0), 0);

  const totalPending = round2(totalPurchase - datedPurchases.reduce((sum, purchase) => sum + purchase.paid, 0));

  const paidCount = datedPurchases.filter(
    (purchase) => purchase.status === "Paid"
  ).length;

  // With the backend, the list is already filtered and the totals come from SQL
  const totals = server.active ? server.summary : null;
  const shown = server.active ? purchases : filteredPurchases;
  const money100 = (paise = 0) => paise / 100;
  const methodKey = { Cash: "cash", Online: "online", UPI: "upi", Card: "card", "Bank Transfer": "bank" }[methodFilter] ?? methodFilter;
  const billed = totals ? money100(totals.totalPaise) : totalPurchase;
  const paidSum = totals ? money100(methodFilter === "all" ? totals.paidPaise : totals.methods[methodKey]) : totalPaid;
  const pending = totals ? money100(totals.totalPaise - totals.paidPaise) : totalPending;
  const pages = Math.max(1, Math.ceil((totals?.matched ?? 0) / PAGE_SIZE));
  useEffect(() => setPage(0), [search, activeFilter, dateFilter]);

  const formTotal = Math.max(
    0,
    linesTotal +
      Number(newPurchase.tax || 0) -
      Number(newPurchase.discount || 0)
  );

  const handleCreatePurchase = async (event) => {
    event.preventDefault();
    setFormError("");

    // Rounded to paise, so 3 × 33.10 is exactly 99.30
    const round = (n) => Math.round(n * 100) / 100;
    const subtotal = round(linesTotal);
    const tax = Number(newPurchase.tax || 0);
    const discount = Number(newPurchase.discount || 0);
    const paid = Number(newPurchase.paid || 0);
    const lines = newPurchase.lines.map((line) => ({
      productId: line.productId,
      name: products.find((p) => p.id === line.productId)?.name,
      quantity: Number(line.quantity),
      cost: Number(line.cost),
      previousPrice: products.find((p) => p.id === line.productId)?.purchasePrice,
    }));
    const items = lines.reduce((sum, line) => sum + line.quantity, 0);

    const total = round(subtotal + tax - discount);

    // Say what is wrong instead of silently not saving
    const error = !newPurchase.supplier.trim()
      ? "Enter the supplier name."
      : lines.some((l) => !l.name)
      ? "Choose a product on every line."
      : lines.some((l) => !Number.isInteger(l.quantity) || l.quantity < 1)
      ? "Quantity must be a whole number, 1 or more."
      : lines.some((l) => !(l.cost >= 0))
      ? "Unit cost cannot be negative."
      : !(tax >= 0) || !(discount >= 0) || !(paid >= 0)
      ? "Tax, discount and amount paid cannot be negative."
      : !(total > 0)
      ? "Purchase total must be more than ₹0. Check the unit cost and discount."
      : paid > total
      ? `Amount paid cannot be more than the total of ${money(total)}.`
      : "";

    if (error) {
      setFormError(error);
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
      lines,
      subtotal,
      tax,
      discount,
      total,
      paid,
      status,
    };

    if (!(await askConfirm(`Save purchase from ${purchase.supplier}, total ₹${purchase.total}?`))) return;

    if (server.active) {
      setSaving(true);
      try {
        const number = await server.create({ ...purchase, method: newPurchase.method });
        setPage(0);
        setShare(purchaseMessage({ ...purchase, id: number }));
        setShowCreateModal(false);
        setNewPurchase(emptyPurchase());
      } catch (error) {
        setFormError(error.message);
      } finally {
        setSaving(false);
      }
      return;
    }

    setPurchases((previous) => [purchase, ...previous]);
    setShare(purchaseMessage(purchase));
    addSupplier(purchase.supplier, purchase.phone);
    addPayment({ party: purchase.supplier, reference: purchase.id, transactionType: "Purchase", type: "Supplier Payment", amount: paid, date: purchase.date, method: newPurchase.method });
    // Add the stock and remember the latest purchase price
    setProducts((previous) =>
      previous.map((product) => {
        const bought = lines.filter((l) => l.productId === product.id);
        if (!bought.length) return product;
        return {
          ...product,
          quantity: product.quantity + bought.reduce((sum, l) => sum + l.quantity, 0),
          purchasePrice: bought[bought.length - 1].cost,
        };
      })
    );
    setShowCreateModal(false);
    setNewPurchase(emptyPurchase());
  };

  const exportCSV = async () => {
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

    const rows = (server.active ? await server.allMatching() : filteredPurchases).map((purchase) => [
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
          onClick={() => {
            setFormError("");
            setShowCreateModal(true);
          }}
        >
          <Plus size={17} />
          Add Purchase
        </button>
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <DateFilter value={dateFilter} onChange={setDateFilter} />
        <PaymentMethodFilter value={methodFilter} onChange={setMethodFilter} />
      </div>

      {loadError && <p role="alert" className="text-sm text-red-600">{loadError}</p>}

      {/* SUMMARY CARDS */}

      <div className="grid grid-cols-2 gap-2.5 min-[701px]:gap-4 min-[1101px]:grid-cols-4">
        <SummaryCard
          icon={ShoppingBag}
          tone="blue"
          label="Total Purchases"
          value={money(billed)}
          hint={`${totals ? totals.bills : datedPurchases.length} purchase records`}
        />
        <SummaryCard
          icon={IndianRupee}
          tone="green"
          label="Amount Paid"
          value={money(paidSum)}
          hint={`${totals ? totals.paidBills : paidCount} fully paid purchases`}
        />
        <SummaryCard
          icon={Clock}
          tone="red"
          label="Pending Payments"
          value={money(pending)}
          hint="Outstanding supplier balance"
        />
        <SummaryCard
          icon={FileText}
          tone="blue"
          label="Total Records"
          value={totals ? totals.bills : datedPurchases.length}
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
              {shown.length > 0 ? (
                shown.map((purchase) => (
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
          Showing {shown.length} of {totals ? totals.matched : purchases.length} purchases
          {server.active && pages > 1 && (
            <span className="ml-3 inline-flex items-center gap-2">
              <button type="button" disabled={page === 0} onClick={() => setPage(page - 1)} className="disabled:opacity-40">Previous</button>
              <span>Page {page + 1} of {pages}</span>
              <button type="button" disabled={page + 1 >= pages} onClick={() => setPage(page + 1)} className="disabled:opacity-40">Next</button>
            </span>
          )}
        </div>
      </section>

      {/* VIEW PURCHASE MODAL */}

      {selectedPurchase && (
        <Modal
          title="Purchase Details"
          subtitle={selectedPurchase.id}
          onClose={closeDetails}
        >
          <div className="grid grid-cols-1 gap-x-5 border-t border-slate-200 min-[481px]:grid-cols-2">
            {[
              ["Supplier", selectedPurchase.supplier],
              ["Phone", <span className="inline-flex items-center gap-1.5">{selectedPurchase.phone || "Not provided"}<WhatsAppButton phone={selectedPurchase.phone} message={`Hello ${selectedPurchase.supplier},\nRegarding purchase ${selectedPurchase.id}.`} /></span>],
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

          {selectedPurchase.total - selectedPurchase.paid > 0.005 && (
            <form onSubmit={recordPayment} className="mt-5 flex items-end gap-3">
              <div className="flex-1">
                <FormGroup label="Pay balance (₹)">
                  <input
                    required
                    type="number"
                    min="0.01"
                    step="0.01"
                    max={Math.round((selectedPurchase.total - selectedPurchase.paid) * 100) / 100}
                    value={payAmount}
                    onChange={(e) => setPayAmount(e.target.value)}
                    className={formInput}
                  />
                </FormGroup>
              </div>
              <FormGroup label="Method">
                <select value={payMethod} onChange={(e) => setPayMethod(e.target.value)} className={formInput}>
                  {paymentMethods.map((m) => <option key={m}>{m}</option>)}
                </select>
              </FormGroup>
              <button type="submit" className={btnPrimary}>
                Record Payment
              </button>
            </form>
          )}

          {selectedPurchase.lines && (
            <button
              type="button"
              onClick={removePurchase}
              className="mt-4 cursor-pointer text-xs font-semibold text-red-600"
            >
              Remove this purchase
            </button>
          )}

          <button
            className={`${btnPrimary} mt-5 w-full`}
            onClick={closeDetails}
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
                onChange={chooseSupplier}
                list="purchase-suppliers"
                placeholder="Choose or type a supplier"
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

            <datalist id="purchase-suppliers">
              {suppliers.map((s) => (
                <option key={s.id} value={s.name} />
              ))}
            </datalist>

            <div className="col-span-full flex flex-col gap-3">
              {newPurchase.lines.map((line, index) => (
                <div
                  key={index}
                  className="grid grid-cols-2 items-end gap-3 rounded-lg border border-slate-200 bg-slate-50 p-3 min-[701px]:grid-cols-[2fr_80px_120px_auto]"
                >
                  <div className="col-span-2 min-[701px]:col-span-1">
                    <FormGroup label="Product *">
                      <select
                        required
                        value={line.productId}
                        onChange={(e) =>
                          updateLine(index, {
                            productId: e.target.value,
                            cost: products.find((p) => p.id === e.target.value)?.purchasePrice ?? "",
                          })
                        }
                        className={formInput}
                      >
                        <option value="">Choose a product</option>
                        {products.map((p) => (
                          <option key={p.id} value={p.id}>
                            {p.name} ({p.quantity} in stock)
                          </option>
                        ))}
                      </select>
                    </FormGroup>
                  </div>

                  <FormGroup label="Qty *">
                    <input
                      required
                      type="number"
                      min="1"
                      value={line.quantity}
                      onChange={(e) => updateLine(index, { quantity: e.target.value })}
                      className={formInput}
                    />
                  </FormGroup>

                  <FormGroup label="Unit cost (₹) *">
                    <input
                      required
                      type="number"
                      min="0"
                      step="0.01"
                      value={line.cost}
                      onChange={(e) => updateLine(index, { cost: e.target.value })}
                      className={formInput}
                    />
                  </FormGroup>

                  <button
                    type="button"
                    disabled={newPurchase.lines.length === 1}
                    onClick={() => setLines((lines) => lines.filter((_, i) => i !== index))}
                    className="h-10 cursor-pointer text-xs font-semibold text-red-600 disabled:opacity-40"
                  >
                    Remove
                  </button>
                </div>
              ))}

              <button
                type="button"
                onClick={() => setLines((lines) => [...lines, { productId: "", quantity: 1, cost: "" }])}
                className="cursor-pointer self-start text-xs font-semibold text-blue-600"
              >
                Add product
              </button>

              <button
                type="button"
                onClick={() => setShowNewProduct(true)}
                className="cursor-pointer self-start text-xs font-semibold text-blue-600"
              >
                Add a new product not in the list
              </button>

              <p className="text-[13px] text-slate-600">Subtotal: <strong>{money(linesTotal)}</strong></p>
            </div>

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

            <FormGroup label="Payment Method">
              <select value={newPurchase.method} onChange={setField("method")} className={formInput}>
                {paymentMethods.map((m) => <option key={m}>{m}</option>)}
              </select>
            </FormGroup>

            <div className="col-span-full flex items-center justify-between gap-[15px] rounded-lg border border-blue-100 bg-blue-50 p-[15px]">
              <span className="text-xs font-semibold text-slate-600">
                Purchase Total
              </span>
              <strong className="text-[19px] font-bold text-blue-600">
                {money(formTotal)}
              </strong>
            </div>

            {formError && (
              <p role="alert" className="col-span-full text-xs font-semibold text-red-600">{formError}</p>
            )}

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
      {showNewProduct && (
        <NewProductModal onSave={addNewProduct} onClose={() => setShowNewProduct(false)} />
      )}
      <SharePrompt data={share} onClose={() => setShare(null)} />
    </div>
  );
}