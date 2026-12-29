import { currency } from "../../utils/format";
import { askConfirm } from "../../components/ui/Confirm";
import { useEffect, useMemo, useState } from "react";
import { PAGE_SIZE } from "../../data/serverExpenses";
import DateFilter, { emptyDateFilter, inDateRange } from "../../components/ui/DateFilter";
import PaymentMethodFilter from "../../components/ui/PaymentMethodFilter";
import {
  Plus,
  Search,
  Download,
  Upload,
  Eye,
  Edit,
  Trash2,
  Wallet,
  CalendarDays,
  TrendingDown,
  Receipt,
} from "lucide-react";

import {
  btnPrimary,
  btnSecondary,
  formInput,
} from "../../components/ui/classes";
import Modal from "../../components/ui/Modal";
import FormGroup from "../../components/ui/FormGroup";
import { useStored } from "../../data/store";
import { useServerExpenses } from "../../data/serverExpenses";
import { useServerProducts } from "../../data/serverProducts";
import { parseExpenseFile } from "../../utils/expenseImport";
import { initialProducts } from "../../data/sampleData";
import { initialExpenses } from "../../data/sampleData";

const categories = [
  "Rent",
  "Electricity",
  "Internet",
  "Salary",
  "Transport",
  "Maintenance",
  "Office Supplies",
  "Marketing",
  "Other",
];

const paymentMethods = ["Cash", "Online", "UPI", "Card", "Bank Transfer", "Credit Card", "Debit Card", "Cheque", "Cash + Online", "Other"];

const NEW_METHOD = "__new__";

const emptyForm = () => ({
  title: "",
  category: "Rent",
  amount: "",
  date: new Date().toLocaleDateString("en-CA"),
  method: "Cash",
  reference: "",
  notes: "",
  productId: "",
});

/* ---------- Tailwind class constants ---------- */

const summaryTones = {
  blue: "bg-blue-50 text-blue-600",
  green: "bg-green-50 text-green-600",
  red: "bg-red-50 text-red-600",
};

const tableHeadings = [
  "Expense ID",
  "Expense Title",
  "Category",
  "Date",
  "Payment Method",
  "Amount",
  "Actions",
];

const thClass =
  "border-b border-slate-200 p-3.5 text-[10px] font-semibold tracking-[0.35px] whitespace-nowrap text-slate-500 uppercase";

// No text colour here on purpose: each cell sets its own.
const tdClass =
  "border-b border-slate-100 px-3.5 py-[15px] text-xs whitespace-nowrap";

const iconButton =
  "flex size-[30px] cursor-pointer items-center justify-center rounded-md border-0 bg-transparent text-slate-500 transition duration-200";

/* ---------- Small presentational helper ---------- */

function SummaryCard({ icon: Icon, tone, label, value }) {
  return (
    <div className="flex min-w-0 flex-col items-start gap-2.5 rounded-[10px] border border-slate-200 bg-white px-3 py-3.5 min-[701px]:flex-row min-[701px]:items-center min-[701px]:gap-[15px] min-[701px]:p-5">
      <div
        className={`flex size-[43px] shrink-0 items-center justify-center rounded-[9px] ${summaryTones[tone]}`}
      >
        <Icon size={21} />
      </div>

      <div className="min-w-0">
        <p className="mb-[5px] text-[10px] font-medium text-slate-500 min-[701px]:text-xs">
          {label}
        </p>
        <h3 className="text-base font-bold text-slate-800 min-[701px]:text-[21px]">
          {value}
        </h3>
      </div>
    </div>
  );
}

// The chosen dates as YYYY-MM-DD, for the server
const dayRange = ({ range, from, to }) => {
  const day = (daysAgo = 0) => new Date(Date.now() - daysAgo * 86_400_000).toLocaleDateString("en-CA");
  const [start, end] = {
    today: [day(), day()], week: [day(6), day()], month: [`${day().slice(0, 7)}-01`, day()], custom: [from, to],
  }[range] ?? [];
  return { from: start, to: end };
};

export default function Expenses() {
  const [localExpenses, setExpenses] = useStored("expenses", initialExpenses);
  const [search, setSearch] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("all");

  const [showForm, setShowForm] = useState(false);
  const [selectedExpense, setSelectedExpense] = useState(null);
  const [editingExpense, setEditingExpense] = useState(null);

  const [form, setForm] = useState(emptyForm);
  const [localProducts] = useStored("products", initialProducts, "rent-sell-products-v1");
  const [toast, setToast] = useState("");
  // Signed-in owners keep expenses on the backend
  const [dateFilter, setDateFilter] = useState(emptyDateFilter);
  const [methodFilter, setMethodFilter] = useState("all");
  const [page, setPage] = useState(0);
  const server = useServerExpenses(setToast, { search, category: categoryFilter, method: methodFilter, page, ...dayRange(dateFilter) });
  const expenses = server.active ? server.expenses : localExpenses;
  const catalogue = useServerProducts(setToast);
  const products = catalogue.active ? catalogue.products : localProducts;
  const [importing, setImporting] = useState(false);
  const allCategories = [...new Set([...categories, ...(server.summary?.categories ?? expenses.map((e) => e.category))])];
  const customMethods = [...new Set(server.summary?.methods.map((m) => ({ cash: "Cash", online: "Online", upi: "UPI", card: "Card", bank: "Bank Transfer" })[m] ?? m) ?? expenses.map((e) => e.method))].filter((m) => !paymentMethods.includes(m));

  const setField = (field) => (event) =>
    setForm((current) => ({ ...current, [field]: event.target.value }));

  const notify = (message) => {
    setToast(message);
    setTimeout(() => setToast(""), 2500);
  };

  const datedExpenses = expenses.filter((expense) => inDateRange(expense.date, dateFilter) && (methodFilter === "all" || expense.method === methodFilter));

  const filteredExpenses = useMemo(() => {
    return datedExpenses.filter((expense) => {
      const searchText = search.toLowerCase();

      const matchesSearch =
        expense.title.toLowerCase().includes(searchText) ||
        expense.id.toLowerCase().includes(searchText) ||
        expense.category.toLowerCase().includes(searchText);

      const matchesCategory =
        categoryFilter === "all" || expense.category === categoryFilter;

      return matchesSearch && matchesCategory;
    });
  }, [expenses, search, categoryFilter, dateFilter, methodFilter]);

  const totalExpenses = datedExpenses.reduce(
    (sum, expense) => sum + Number(expense.amount),
    0
  );

  const highestExpense = Math.max(0, ...datedExpenses.map((expense) => Number(expense.amount)));

  const averageExpense =
    datedExpenses.length > 0 ? totalExpenses / datedExpenses.length : 0;

  // With the backend, the list is already filtered and the totals come from SQL
  const totals = server.active ? server.summary : null;
  const shown = server.active ? expenses : filteredExpenses;
  const total = totals ? totals.totalPaise / 100 : totalExpenses;
  const records = totals ? totals.bills : datedExpenses.length;
  const highest = totals ? totals.highestPaise / 100 : highestExpense;
  const average = totals ? (records ? total / records : 0) : averageExpense;
  const pages = Math.max(1, Math.ceil((totals?.matched ?? 0) / PAGE_SIZE));
  useEffect(() => setPage(0), [search, categoryFilter, methodFilter, dateFilter]);

  const openCreate = () => {
    setEditingExpense(null);
    setForm(emptyForm());
    setShowForm(true);
  };

  const openEdit = (expense) => {
    setEditingExpense(expense);
    setForm({
      title: expense.title,
      category: expense.category,
      amount: String(expense.amount),
      date: expense.date,
      method: expense.method,
      customMethod: "",
      reference: expense.reference || "",
      notes: expense.notes || "",
      productId: expense.productId || "",
    });
    setSelectedExpense(null);
    setShowForm(true);
  };

  const closeForm = () => {
    setShowForm(false);
    setEditingExpense(null);
  };

  const saveExpense = async (event) => {
    event.preventDefault();

    if (!form.title.trim() || Number(form.amount) <= 0) {
      notify("Please enter a valid expense title and amount.");
      return;
    }

    if (!form.date) {
      notify("Please select an expense date.");
      return;
    }

    const method = form.method === NEW_METHOD ? (form.customMethod ?? "").trim() : form.method;
    if (!method) {
      notify("Enter the payment method name.");
      return;
    }

    const expenseData = {
      title: form.title.trim(),
      category: form.category,
      amount: Number(form.amount),
      date: form.date,
      method,
      reference: form.reference.trim(),
      notes: form.notes.trim(),
      productId: form.productId,
    };

    if (!(await askConfirm(editingExpense ? "Save changes to this expense?" : "Add this expense?"))) return;

    if (server.active) {
      try {
        await server.save(expenseData, editingExpense);
      } catch (error) {
        notify(error.message);
        return;
      }
      notify("Expense saved.");
      closeForm();
      return;
    }

    if (editingExpense) {
      setExpenses((previous) =>
        previous.map((expense) =>
          expense.id === editingExpense.id
            ? { ...expense, ...expenseData }
            : expense
        )
      );

      notify("Expense updated successfully.");
    } else {
      const newExpense = {
        id: `EXP-${Date.now()}`,
        ...expenseData,
      };

      setExpenses((previous) => [newExpense, ...previous]);

      notify("Expense added successfully.");
    }

    closeForm();
  };

  const deleteExpense = async (expense) => {
    const confirmed = await askConfirm(
      `Are you sure you want to delete "${expense.title}"?`
    );

    if (!confirmed) return;

    if (server.active) {
      try {
        await server.remove(expense);
        setSelectedExpense(null);
        notify("Expense deleted successfully.");
      } catch (error) {
        notify(error.message);
      }
      return;
    }

    setExpenses((previous) =>
      previous.filter((item) => item.id !== expense.id)
    );

    setSelectedExpense(null);
    notify("Expense deleted successfully.");
  };

  const importFile = async (event) => {
    const input = event.target;
    const file = input.files?.[0];
    if (!file) return;
    try {
      const { rows, errors } = parseExpenseFile(await file.text(), products);
      if (!rows.length) {
        setToast(errors[0] ?? "No expenses found in this file.");
        return;
      }
      const warning = errors.length ? ` ${errors.length} row(s) cannot be read and will be left out (first: ${errors[0]}).` : "";
      if (!(await askConfirm(`Import ${rows.length} expenses into the current branch?${warning}`))) return;
      setImporting(true);
      const { added, skipped, failed } = await server.importRows(rows);
      // Stays on screen until the next message, so failures can be read
      setToast(`Imported ${added}. Already imported: ${skipped}. Failed: ${failed.length}${failed.length ? ` (${failed[0]})` : ""}.`);
    } catch (error) {
      setToast(error.message);
    } finally {
      setImporting(false);
      input.value = "";
    }
  };

  const exportCSV = async () => {
    const headers = [
      "Expense ID",
      "Title",
      "Category",
      "Amount",
      "Date",
      "Payment Method",
      "Reference",
      "Notes",
      "Product",
    ];

    const rows = (server.active ? await server.allMatching() : filteredExpenses).map((expense) => [
      expense.id,
      expense.title,
      expense.category,
      expense.amount,
      expense.date,
      expense.method,
      expense.reference,
      expense.notes,
      products.find((p) => p.id === expense.productId)?.name ?? "",
    ]);

    const csv = [headers, ...rows]
      .map((row) =>
        row
          .map((value) => `"${String(value ?? "").replace(/"/g, '""')}"`)
          .join(",")
      )
      .join("\n");

    const blob = new Blob([csv], {
      type: "text/csv;charset=utf-8;",
    });

    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");

    link.href = url;
    link.download = "expenses-report.csv";
    link.click();

    URL.revokeObjectURL(url);

    notify("Expense report exported.");
  };

  return (
    <div className="flex w-full min-w-0 flex-col gap-4 text-slate-800 min-[701px]:gap-[22px]">
      {/* TOAST */}

      {toast && (
        <div className="fixed top-[75px] right-3 z-[10000] max-w-[calc(100vw-24px)] rounded-[7px] border-l-4 border-blue-600 bg-slate-800 px-[19px] py-[13px] text-xs text-white shadow-[0_5px_20px_rgba(15,23,42,0.15)] min-[701px]:top-[85px] min-[701px]:right-[25px]">
          {toast}
        </div>
      )}

      {/* HEADER */}

      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-[21px] font-bold text-slate-800 min-[701px]:text-[25px]">
            Expenses
          </h1>
          <p className="mt-1.5 text-[13px] text-slate-500">
            Track and manage your business expenses.
          </p>
        </div>

        <div className="flex w-full flex-col gap-2.5 min-[701px]:w-auto min-[701px]:flex-row">
          <button className={btnSecondary} onClick={exportCSV}>
            <Download size={16} />
            Export
          </button>

          {server.active && (
            <label className={`${btnSecondary} cursor-pointer`}>
              <Upload size={16} />
              {importing ? "Importing…" : "Import"}
              <input type="file" accept=".csv,.json" className="sr-only" disabled={importing} onChange={importFile} />
            </label>
          )}

          <button className={btnPrimary} onClick={openCreate}>
            <Plus size={16} />
            Add Expense
          </button>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <DateFilter value={dateFilter} onChange={setDateFilter} />
        <PaymentMethodFilter value={methodFilter} onChange={setMethodFilter} extra={["Cash + Online", ...customMethods]} />
      </div>

      {/* SUMMARY CARDS */}

      <div className="grid grid-cols-2 gap-2.5 min-[701px]:gap-4 min-[1101px]:grid-cols-4">
        <SummaryCard
          icon={Wallet}
          tone="blue"
          label="Total Expenses"
          value={currency(total)}
        />
        <SummaryCard
          icon={CalendarDays}
          tone="blue"
          label="Entries"
          value={records}
        />
        <SummaryCard
          icon={TrendingDown}
          tone="green"
          label="Highest Expense"
          value={currency(highest)}
        />
        <SummaryCard
          icon={Receipt}
          tone="red"
          label="Average Expense"
          value={currency(average)}
        />
      </div>

      {/* EXPENSE TABLE */}

      <section className="overflow-hidden rounded-[10px] border border-slate-200 bg-white">
        <div className="flex flex-col items-start justify-between gap-[15px] p-[17px] min-[701px]:flex-row min-[701px]:items-center min-[701px]:p-5">
          <div>
            <h2 className="text-base font-semibold text-slate-800">
              Expense Records
            </h2>
            <p className="mt-[5px] text-xs text-slate-500">
              All recorded business expenses.
            </p>
          </div>

          <span className="rounded-md bg-blue-50 px-3 py-1.5 text-[11px] font-semibold text-blue-600">
            {totals ? totals.matched : filteredExpenses.length} Records
          </span>
        </div>

        {/* FILTERS */}

        <div className="flex flex-col items-stretch justify-between gap-[15px] border-y border-slate-200 bg-slate-50 p-[13px] min-[701px]:flex-row min-[701px]:flex-wrap min-[701px]:items-center min-[701px]:px-5 min-[701px]:py-3.5">
          <div className="flex h-10 w-full max-w-full items-center gap-[9px] rounded-[7px] border border-slate-200 bg-white px-[11px] text-slate-400 focus-within:border-blue-600 focus-within:shadow-[0_0_0_3px_rgba(37,99,235,0.08)] min-[701px]:w-[300px]">
            <Search size={17} />

            <input
              placeholder="Search expenses..."
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              className="w-full min-w-0 border-0 bg-transparent p-0 text-xs text-slate-800 outline-none placeholder:text-slate-400"
            />
          </div>

          <select
            value={categoryFilter}
            onChange={(event) => setCategoryFilter(event.target.value)}
            className={`${formInput} min-[701px]:w-[200px]`}
          >
            <option value="all">All Categories</option>

            {allCategories.map((category) => (
              <option key={category} value={category}>
                {category}
              </option>
            ))}
          </select>
        </div>

        {/* TABLE */}

        <div className="w-full overflow-x-auto">
          <table className="w-full min-w-[900px] border-collapse text-left">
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
              {shown.map((expense) => (
                <tr
                  key={expense.id}
                  className="hover:bg-slate-50 [&:last-child>td]:border-b-0"
                >
                  <td className={`${tdClass} font-bold text-blue-600`}>
                    {expense.id}
                  </td>

                  <td className={`${tdClass} font-semibold text-slate-800`}>
                    {expense.title}
                  </td>

                  <td className={tdClass}>
                    <span className="inline-block rounded-[5px] bg-slate-100 px-[9px] py-[5px] text-[10px] font-semibold text-slate-600">
                      {expense.category}
                    </span>
                  </td>

                  <td className={`${tdClass} text-slate-600`}>
                    {expense.date}
                  </td>

                  <td className={`${tdClass} text-slate-600`}>
                    {expense.method}
                  </td>

                  <td className={`${tdClass} font-bold text-red-600`}>
                    {currency(expense.amount)}
                  </td>

                  <td className={tdClass}>
                    <div className="flex items-center gap-[5px]">
                      <button
                        title="View"
                        className={`${iconButton} hover:bg-blue-50 hover:text-blue-600`}
                        onClick={() => setSelectedExpense(expense)}
                      >
                        <Eye size={15} />
                      </button>

                      <button
                        title="Edit"
                        className={`${iconButton} hover:bg-blue-50 hover:text-blue-600`}
                        onClick={() => openEdit(expense)}
                      >
                        <Edit size={15} />
                      </button>

                      <button
                        title="Delete"
                        className={`${iconButton} hover:bg-red-50 hover:text-red-600`}
                        onClick={() => deleteExpense(expense)}
                      >
                        <Trash2 size={15} />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>

          {shown.length === 0 && (
            <div className="flex flex-col items-center px-5 py-[45px] text-center text-slate-400">
              <Wallet size={36} />
              <h3 className="mt-3 mb-[5px] text-sm font-semibold text-slate-700">
                No expenses found
              </h3>
              <p className="text-xs">
                Try changing your search or category filter.
              </p>
            </div>
          )}
        </div>

        <div className="border-t border-slate-200 p-[13px] text-[11px] text-slate-500 min-[701px]:px-5 min-[701px]:py-3.5">
          Showing {shown.length} of {totals ? totals.matched : expenses.length} expenses
          {server.active && pages > 1 && (
            <span className="ml-3 inline-flex items-center gap-2">
              <button type="button" disabled={page === 0} onClick={() => setPage(page - 1)} className="disabled:opacity-40">Previous</button>
              <span>Page {page + 1} of {pages}</span>
              <button type="button" disabled={page + 1 >= pages} onClick={() => setPage(page + 1)} className="disabled:opacity-40">Next</button>
            </span>
          )}
        </div>
      </section>

      {/* ADD / EDIT MODAL */}

      {showForm && (
        <Modal
          title={editingExpense ? "Edit Expense" : "Add New Expense"}
          subtitle="Enter your business expense details."
          size="lg"
          onClose={closeForm}
        >
          <form
            className="grid grid-cols-1 gap-4 min-[481px]:grid-cols-2"
            onSubmit={saveExpense}
          >
            <FormGroup label="Expense Title *">
              <input
                required
                maxLength={150}
                value={form.title}
                onChange={setField("title")}
                placeholder="Enter expense title"
                className={formInput}
              />
            </FormGroup>

            <FormGroup label="Category *">
              <select
                value={form.category}
                onChange={setField("category")}
                className={formInput}
              >
                {allCategories.map((category) => (
                  <option key={category} value={category}>
                    {category}
                  </option>
                ))}
              </select>
            </FormGroup>

            <FormGroup label="Amount (₹) *">
              <input
                required
                type="number"
                min="0.01"
                step="0.01"
                value={form.amount}
                onChange={setField("amount")}
                placeholder="Enter amount"
                className={formInput}
              />
            </FormGroup>

            <FormGroup label="Expense Date *">
              <input
                required
                type="date"
                value={form.date}
                onChange={setField("date")}
                className={formInput}
              />
            </FormGroup>

            <FormGroup label="Payment Method *">
              <select
                value={form.method}
                onChange={setField("method")}
                className={formInput}
              >
                {[...paymentMethods, ...customMethods].map((method) => (
                  <option key={method}>{method}</option>
                ))}
                <option value={NEW_METHOD}>Add your own…</option>
              </select>
            </FormGroup>

            {form.method === NEW_METHOD && (
              <FormGroup label="Payment method name *">
                <input required maxLength={40} value={form.customMethod ?? ""} onChange={setField("customMethod")} className={formInput} />
              </FormGroup>
            )}

            <FormGroup label="Transaction Reference">
              <input
                maxLength={100}
                value={form.reference}
                onChange={setField("reference")}
                placeholder="Optional transaction ID"
                className={formInput}
              />
            </FormGroup>

            <FormGroup label="Related product (optional)">
              <select value={form.productId} onChange={setField("productId")} className={formInput}>
                <option value="">None</option>
                {products.map((p) => (
                  <option key={p.id} value={p.id}>{p.name}</option>
                ))}
              </select>
            </FormGroup>

            <div className="col-span-full">
              <FormGroup label="Notes">
                <textarea
                  rows="3"
                  maxLength={2000}
                  value={form.notes}
                  onChange={setField("notes")}
                  placeholder="Additional information..."
                  className={`${formInput} h-auto resize-y py-2.5`}
                />
              </FormGroup>
            </div>

            <div className="col-span-full flex flex-col-reverse gap-2.5 border-t border-slate-200 pt-3 min-[481px]:flex-row min-[481px]:justify-end">
              <button
                type="button"
                className={`${btnSecondary} w-full min-[481px]:w-auto`}
                onClick={closeForm}
              >
                Cancel
              </button>

              <button
                type="submit"
                className={`${btnPrimary} w-full min-[481px]:w-auto`}
              >
                {editingExpense ? "Update Expense" : "Save Expense"}
              </button>
            </div>
          </form>
        </Modal>
      )}

      {/* DETAILS MODAL */}

      {selectedExpense && (
        <Modal
          title="Expense Details"
          subtitle={selectedExpense.id}
          onClose={() => setSelectedExpense(null)}
        >
          <div className="mb-4 rounded-lg border border-blue-100 bg-blue-50 p-4 text-center">
            <span className="text-xs font-medium text-slate-500">
              Expense Amount
            </span>
            <h2 className="mt-1 text-[26px] font-bold text-blue-600">
              {currency(selectedExpense.amount)}
            </h2>
          </div>

          <div className="border-t border-slate-200">
            {[
              ["Expense Title", selectedExpense.title],
              ["Category", selectedExpense.category],
              ["Date", selectedExpense.date],
              ["Payment Method", selectedExpense.method],
              ["Reference", selectedExpense.reference || "—"],
              ...(selectedExpense.productId
                ? [
                    ["Product", products.find((p) => p.id === selectedExpense.productId)?.name ?? "Deleted product"],
                    [
                      "All expenses on this product",
                      currency(totals
                        ? (totals.products[selectedExpense.productId] ?? 0) / 100
                        : expenses
                          .filter((e) => e.productId === selectedExpense.productId)
                          .reduce((sum, e) => sum + Number(e.amount), 0)),
                    ],
                  ]
                : []),
              ["Notes", selectedExpense.notes || "No notes"],
            ].map(([label, value]) => (
              <div
                key={label}
                className="flex items-start justify-between gap-5 border-b border-slate-200 py-[13px]"
              >
                <span className="shrink-0 text-[11px] text-slate-500">
                  {label}
                </span>
                <strong className="text-right text-[13px] font-semibold [overflow-wrap:anywhere] text-slate-800">
                  {value}
                </strong>
              </div>
            ))}
          </div>

          <div className="mt-5 flex flex-col-reverse gap-2.5 min-[481px]:flex-row min-[481px]:justify-end">
            <button
              className={`${btnSecondary} w-full min-[481px]:w-auto`}
              onClick={() => setSelectedExpense(null)}
            >
              Close
            </button>

            <button
              className={`${btnPrimary} w-full min-[481px]:w-auto`}
              onClick={() => openEdit(selectedExpense)}
            >
              <Edit size={15} />
              Edit Expense
            </button>
          </div>
        </Modal>
      )}
    </div>
  );
}