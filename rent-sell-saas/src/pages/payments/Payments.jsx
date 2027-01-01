import { currency } from "../../utils/format";
import { askConfirm } from "../../components/ui/Confirm";
import SharePrompt from "../../components/ui/SharePrompt";
import { receiptMessage } from "../../data/messages";
import WhatsAppButton from "../../components/ui/WhatsAppButton";
import { useMemo, useState } from "react";
import {
  Plus,
  Download,
  Eye,
  Edit,
  Trash2,
  X,
  Wallet,
  IndianRupee,
  CheckCircle,
  Clock,
  ArrowDownLeft,
  ArrowUpRight,
} from "lucide-react";

import {
  btnPrimary,
  btnSecondary,
  formInput,
} from "../../components/ui/classes";
import Modal from "../../components/ui/Modal";
import FormGroup from "../../components/ui/FormGroup";
import {
  AmountBanner,
  DetailRows,
  EmptyState,
  FormActions,
  PanelHeading,
  SearchBox,
  SummaryCard,
  SummaryGrid,
  TableWrap,
  Toast,
  StatusBadge,
  footerClass,
  iconButtonDanger,
  iconButtonHover,
  pageStack,
  panelClass,
  rowClass,
  selectClass,
  tdClass,
  textareaClass,
  toolbarClass,
} from "../../components/ui/common";
import { useStored } from "../../data/store";
import { useServerPayments } from "../../data/serverPayments";
import { initialPayments, initialExpenses, initialCustomers, initialSuppliers } from "../../data/sampleData";
import DateFilter, { emptyDateFilter, inDateRange } from "../../components/ui/DateFilter";
import PaymentMethodFilter from "../../components/ui/PaymentMethodFilter";

const emptyForm = {
  party: "",
  type: "Customer Payment",
  reference: "",
  transactionType: "Sales",
  amount: "",
  date: new Date().toLocaleDateString("en-CA"),
  method: "Cash",
  status: "Completed",
  notes: "",
};

export default function Payments() {
  const [localPayments, setPayments] = useStored("payments", initialPayments);
  const [localExpenses] = useStored("expenses", initialExpenses);
  // Signed-in owners read payments from the backend, which already includes expenses
  const [loadError, setLoadError] = useState("");
  const server = useServerPayments(setLoadError);
  const payments = server.active ? server.payments : localPayments;
  const expenses = server.active ? [] : localExpenses;
  const [search, setSearch] = useState("");
  const [customers] = useStored("customers", initialCustomers);
  const [suppliers] = useStored("suppliers", initialSuppliers);
  const phoneOf = (name) =>
    (server.active ? payments.find((p) => p.party === name && p.phone) : [...customers, ...suppliers].find((c) => c.name === name))?.phone;
  const [typeFilter, setTypeFilter] = useState("all");
  const [statusFilter, setStatusFilter] = useState("all");
  const [dateFilter, setDateFilter] = useState(emptyDateFilter);
  const [methodFilter, setMethodFilter] = useState("all");
  // Expenses are read from the Expenses page, so edits and deletes there show here too
  const allPayments = [
    ...payments,
    ...expenses.map((expense) => ({
      id: expense.id,
      party: expense.title,
      type: "Expense",
      reference: expense.reference || "",
      transactionType: expense.category,
      amount: Number(expense.amount),
      date: expense.date,
      method: expense.method,
      status: "Completed",
      notes: expense.notes || "",
      fromExpense: true,
    })),
  ].sort((a, b) => b.date.localeCompare(a.date));
  const dated = allPayments.filter((payment) => inDateRange(payment.date, dateFilter) && (methodFilter === "all" || payment.method === methodFilter));

  const [showForm, setShowForm] = useState(false);
  const [selectedPayment, setSelectedPayment] = useState(null);
  const [editingPayment, setEditingPayment] = useState(null);

  const [form, setForm] = useState(emptyForm);
  const [toast, setToast] = useState("");
  const [share, setShare] = useState(null);

  const notify = (message) => {
    setToast(message);
    setTimeout(() => setToast(""), 2500);
  };

  const filteredPayments = useMemo(() => {
    return dated.filter((payment) => {
      const query = search.toLowerCase();

      const matchesSearch =
        payment.id.toLowerCase().includes(query) ||
        payment.party.toLowerCase().includes(query) ||
        payment.reference.toLowerCase().includes(query);

      const matchesType =
        typeFilter === "all" || payment.type === typeFilter;

      const matchesStatus =
        statusFilter === "all" || payment.status === statusFilter;

      return matchesSearch && matchesType && matchesStatus;
    });
  }, [dated, search, typeFilter, statusFilter]);

  const completedPayments = dated.filter(
    (payment) => payment.status === "Completed"
  );

  const pendingPayments = dated.filter(
    (payment) => payment.status === "Pending"
  );

  const failedPayments = dated.filter(
    (payment) => payment.status === "Failed"
  );

  const totalReceived = completedPayments
    .filter((payment) => payment.type === "Customer Payment")
    .reduce((sum, payment) => sum + Number(payment.amount), 0);

  const totalPaid = completedPayments
    .filter((payment) => payment.type === "Supplier Payment")
    .reduce((sum, payment) => sum + Number(payment.amount), 0);

  const totalRefunds = completedPayments
    .filter((payment) => payment.type === "Refund")
    .reduce((sum, payment) => sum + Number(payment.amount), 0);

  const totalExpense = completedPayments
    .filter((payment) => payment.type === "Expense")
    .reduce((sum, payment) => sum + Number(payment.amount), 0);

  const pendingAmount = pendingPayments.reduce(
    (sum, payment) => sum + Number(payment.amount),
    0
  );

  const openCreate = () => {
    setEditingPayment(null);
    setForm({
      ...emptyForm,
      date: new Date().toLocaleDateString("en-CA"),
    });
    setShowForm(true);
  };

  const openEdit = (payment) => {
    setEditingPayment(payment);

    setForm({
      party: payment.party,
      type: payment.type,
      reference: payment.reference,
      transactionType: payment.transactionType,
      amount: String(payment.amount),
      date: payment.date,
      method: payment.method,
      status: payment.status,
      notes: payment.notes || "",
    });

    setSelectedPayment(null);
    setShowForm(true);
  };

  const savePayment = async (event) => {
    event.preventDefault();

    if (!form.party.trim() || Number(form.amount) <= 0) {
      notify("Please enter a valid party name and amount.");
      return;
    }

    const paymentData = {
      ...form,
      party: form.party.trim(),
      amount: Number(form.amount),
      reference: form.reference.trim(),
      notes: form.notes.trim(),
    };

    if (!(await askConfirm(editingPayment ? "Save changes to this payment?" : "Add this payment?"))) return;

    if (server.active) {
      try {
        await server.save(paymentData, editingPayment);
      } catch (error) {
        notify(error.message);
        return;
      }
      setShare(receiptMessage(paymentData, phoneOf(paymentData.party)));
      notify("Payment saved.");
    } else if (editingPayment) {
      setPayments((previous) =>
        previous.map((payment) =>
          payment.id === editingPayment.id
            ? { ...payment, ...paymentData }
            : payment
        )
      );

      setShare(receiptMessage(paymentData, phoneOf(paymentData.party)));
      notify("Payment updated successfully.");
    } else {
      const newPayment = {
        id: `PAY-${Date.now()}`,
        ...paymentData,
      };

      setPayments((previous) => [newPayment, ...previous]);

      setShare(receiptMessage(paymentData, phoneOf(paymentData.party)));
      notify("Payment added successfully.");
    }

    setShowForm(false);
    setEditingPayment(null);
  };

  const confirmHandover = async (payment) => {
    if (!(await askConfirm(`Have you received ${currency(payment.amount)} in cash from ${payment.collectedByName}?`))) return;
    if (server.active) {
      try {
        await server.verify(payment);
      } catch (error) {
        notify(error.message);
        return;
      }
    } else setPayments((previous) =>
      previous.map((item) =>
        item.id === payment.id ? { ...item, verificationStatus: "Verified" } : item
      )
    );
    setSelectedPayment(null);
    notify("Cash marked as received.");
  };

  // Not limited by the date filter: old cash that was never handed over must stay visible
  const awaitingHandover = payments.filter((p) => p.verificationStatus === "Pending Handover");

  const deletePayment = async (payment) => {
    const confirmed = await askConfirm(
      `Delete payment ${payment.id}?`
    );

    if (!confirmed) return;

    if (server.active) {
      try {
        await server.remove(payment);
      } catch (error) {
        notify(error.message);
        return;
      }
    } else setPayments((previous) =>
      previous.filter((item) => item.id !== payment.id)
    );

    setSelectedPayment(null);
    notify("Payment deleted successfully.");
  };

  const exportCSV = () => {
    const headers = [
      "Payment ID",
      "Party",
      "Payment Type",
      "Reference",
      "Transaction Type",
      "Amount",
      "Date",
      "Method",
      "Status",
      "Notes",
      "Customer ID",
      "Collected By (Staff ID)",
      "Collected At",
      "Verification",
    ];

    const rows = filteredPayments.map((payment) => [
      payment.id,
      payment.party,
      payment.type,
      payment.reference,
      payment.transactionType,
      payment.amount,
      payment.date,
      payment.method,
      payment.status,
      payment.notes,
      payment.customerId,
      payment.collectedBy,
      payment.collectedAt,
      payment.verificationStatus,
    ]);

    const csv = [headers, ...rows]
      .map((row) =>
        row
          .map((value) =>
            `"${String(value ?? "").replace(/"/g, '""')}"`
          )
          .join(",")
      )
      .join("\n");

    const blob = new Blob([csv], {
      type: "text/csv;charset=utf-8;",
    });

    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");

    link.href = url;
    link.download = "payments-report.csv";
    link.click();

    URL.revokeObjectURL(url);
    notify("Payment report exported.");
  };

  const setField = (field) => (event) =>
    setForm((current) => ({ ...current, [field]: event.target.value }));

  const statusTone = {
    Completed: "green",
    Pending: "amber",
    Failed: "red",
  };

  return (
    <div className={pageStack}>
      <Toast message={toast} />

      {/* HEADER */}

      <div className="flex flex-wrap items-center gap-2">
        <div className="w-full md:w-auto md:min-w-[220px] md:flex-1">
          <SearchBox
              value={search}
              onChange={setSearch}
              placeholder="Search payment, party or reference..."
            />
        </div>
        <div className="bill-tools">
          <DateFilter compact value={dateFilter} onChange={setDateFilter} />
          <PaymentMethodFilter allLabel="Payment" value={methodFilter} onChange={setMethodFilter} />
        <button className={btnSecondary} onClick={exportCSV} aria-label="Export CSV">
          <Download size={16} />
          <span className="btn-label">Export</span>
        </button>

        <button className={btnPrimary} onClick={openCreate}>
          <Plus size={16} />
          <span>Add<span className="btn-label"> Payment</span></span>
        </button>
        </div>
      </div>

      {loadError && <p role="alert" className="text-sm text-red-600">{loadError}</p>}

      {/* SUMMARY CARDS */}

      <SummaryGrid compact>
        <SummaryCard
          icon={ArrowDownLeft}
          tone="green"
          label="Total Received"
          value={currency(totalReceived)}
        />
        <SummaryCard
          icon={ArrowUpRight}
          tone="blue"
          label="Supplier Payments"
          value={currency(totalPaid)}
        />
        <SummaryCard
          icon={IndianRupee}
          tone="red"
          label="Total Refunds"
          value={currency(totalRefunds)}
        />
        <SummaryCard
          icon={Wallet}
          tone="red"
          label="Expenses"
          value={currency(totalExpense)}
        />
        <SummaryCard
          icon={Clock}
          tone="amber"
          label="Pending Payments"
          value={currency(pendingAmount)}
        />
      </SummaryGrid>

      {/* STATUS OVERVIEW */}

      <div className="grid grid-cols-3 gap-2.5">
        {[
          [CheckCircle, "Completed", completedPayments.length, "text-green-600"],
          [Clock, "Pending", pendingPayments.length, "text-amber-600"],
          [X, "Failed", failedPayments.length, "text-red-600"],
        ].map(([Icon, label, count, color]) => (
          <div
            key={label}
            className="flex items-center gap-3 rounded-[10px] border border-slate-200 bg-white px-3 py-2"
          >
            <Icon size={17} className={color} />
            <div className="flex flex-col gap-[3px]">
              <span className="text-[11px] text-slate-500">{label}</span>
              <strong className="text-base font-bold text-slate-800">
                {count}
              </strong>
            </div>
          </div>
        ))}
      </div>

      {awaitingHandover.length > 0 && (
        <p className="rounded-[10px] border border-amber-300 bg-amber-50 px-[18px] py-3.5 text-xs text-amber-800">
          Staff are holding <strong>{currency(awaitingHandover.reduce((sum, p) => sum + Number(p.amount), 0))}</strong> in
          cash from {awaitingHandover.length} payment(s). Mark each one as received once it is handed to you.
        </p>
      )}

      {/* PAYMENT TABLE */}

      <section className={panelClass}>
        <PanelHeading
          title="Payment Transactions"
          subtitle="View and manage all payment records."
          badge={`${filteredPayments.length} Records`}
        />

        <div className={toolbarClass}>

          <div className="flex flex-col gap-2.5 min-[701px]:flex-row">
            <select
              value={typeFilter}
              onChange={(event) => setTypeFilter(event.target.value)}
              className={selectClass}
            >
              <option value="all">All Payment Types</option>
              <option value="Customer Payment">Customer Payment</option>
              <option value="Supplier Payment">Supplier Payment</option>
              <option value="Refund">Refund</option>
              <option value="Expense">Expense</option>
            </select>

            <select
              value={statusFilter}
              onChange={(event) => setStatusFilter(event.target.value)}
              className={selectClass}
            >
              <option value="all">All Statuses</option>
              <option value="Completed">Completed</option>
              <option value="Pending">Pending</option>
              <option value="Failed">Failed</option>
            </select>
          </div>
        </div>

        <TableWrap
          minWidth={1250}
          headings={[
            "Payment ID",
            "Party Name",
            "Payment Type",
            "Reference",
            "Date",
            "Method",
            "Amount",
            "Status",
            "Collected By",
            "Actions",
          ]}
        >
          {filteredPayments.map((payment) => (
            <tr key={payment.id} className={rowClass}>
              <td className={`${tdClass} font-bold text-blue-600`}>
                {payment.id}
              </td>
              <td className={`${tdClass} font-semibold text-slate-800`}>
                {payment.party}
              </td>
              <td className={`${tdClass} text-slate-600`}>{payment.type}</td>
              <td className={`${tdClass} text-slate-600`}>
                {payment.reference || "—"}
              </td>
              <td className={`${tdClass} text-slate-600`}>{payment.date}</td>
              <td className={`${tdClass} text-slate-600`}>{payment.method}</td>
              <td className={`${tdClass} font-bold text-slate-800`}>
                {currency(payment.amount)}
              </td>
              <td className={tdClass}>
                <StatusBadge tone={statusTone[payment.status]}>
                  {payment.status}
                </StatusBadge>
              </td>
              <td className={`${tdClass} text-slate-600`}>
                {payment.collectedByName ? (
                  <div className="flex flex-col items-start gap-1">
                    <span className="font-semibold text-slate-800">{payment.collectedByName}</span>
                    <span>{new Date(payment.collectedAt).toLocaleString("en-IN")}</span>
                    {payment.verificationStatus === "Pending Handover" ? (
                      <button
                        type="button"
                        className="font-semibold text-amber-700 underline"
                        onClick={() => confirmHandover(payment)}
                      >
                        Mark cash received
                      </button>
                    ) : (
                      <span className="text-green-600">Verified</span>
                    )}
                  </div>
                ) : (
                  "—"
                )}
              </td>
              <td className={tdClass}>
                <div className="flex items-center gap-[5px]">
                  <button
                    title="View"
                    className={iconButtonHover}
                    onClick={() => setSelectedPayment(payment)}
                  >
                    <Eye size={15} />
                  </button>
                  {!payment.fromExpense && !payment.locked && (
                    <>
                  <button
                    title="Edit"
                    className={iconButtonHover}
                    onClick={() => openEdit(payment)}
                  >
                    <Edit size={15} />
                  </button>
                  <button
                    title="Delete"
                    className={iconButtonDanger}
                    onClick={() => deletePayment(payment)}
                  >
                    <Trash2 size={15} />
                  </button>
                    </>
                  )}
                </div>
              </td>
            </tr>
          ))}
        </TableWrap>

        {filteredPayments.length === 0 && (
          <EmptyState
            icon={Wallet}
            title="No payments found"
            text="Try changing your search or filters."
          />
        )}

        <div className={footerClass}>
          Showing {filteredPayments.length} of {allPayments.length} payments
        </div>
      </section>

      {/* ADD / EDIT MODAL */}

      {showForm && (
        <Modal
          title={editingPayment ? "Edit Payment" : "Add Payment"}
          subtitle="Enter transaction information."
          size="lg"
          onClose={() => setShowForm(false)}
        >
          <form
            className="grid grid-cols-1 gap-4 min-[481px]:grid-cols-2"
            onSubmit={savePayment}
          >
            <FormGroup label="Party Name *">
              <input
                required
                value={form.party}
                onChange={setField("party")}
                placeholder="Customer or supplier name"
                className={formInput}
              />
            </FormGroup>

            <FormGroup label="Payment Type *">
              <select
                value={form.type}
                onChange={setField("type")}
                className={formInput}
              >
                <option>Customer Payment</option>
                <option>Supplier Payment</option>
                <option>Refund</option>
              </select>
            </FormGroup>

            {server.active && (
              <p className="col-span-full text-xs text-slate-500">
                A payment added here does not reduce a bill's balance. To do that, record it on the Sales, Rentals or Purchases page.
              </p>
            )}

            {!server.active && <FormGroup label="Transaction Type *">
              <select
                value={form.transactionType}
                onChange={setField("transactionType")}
                className={formInput}
              >
                <option>Sales</option>
                <option>Rental</option>
                <option>Purchase</option>
                <option>Other</option>
              </select>
            </FormGroup>}

            <FormGroup label="Invoice / Reference Number">
              <input
                value={form.reference}
                onChange={setField("reference")}
                placeholder="INV-001 / RNT-001"
                className={formInput}
              />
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

            <FormGroup label="Payment Date *">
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
                <option>Cash</option>
                <option>Online</option>
                <option>UPI</option>
                <option>Card</option>
                <option>Bank Transfer</option>
                <option>Credit Card</option>
                <option>Debit Card</option>
                <option>Cheque</option>
                <option>Cash + Online</option>
                <option>Other</option>
              </select>
            </FormGroup>

            {!server.active && <FormGroup label="Payment Status *">
              <select
                value={form.status}
                onChange={setField("status")}
                className={formInput}
              >
                <option>Completed</option>
                <option>Pending</option>
                <option>Failed</option>
              </select>
            </FormGroup>}

            <div className="col-span-full">
              <FormGroup label="Notes">
                <textarea
                  rows="3"
                  value={form.notes}
                  onChange={setField("notes")}
                  placeholder="Additional transaction details..."
                  className={textareaClass}
                />
              </FormGroup>
            </div>

            <FormActions
              onCancel={() => setShowForm(false)}
              submitLabel={editingPayment ? "Update Payment" : "Save Payment"}
            />
          </form>
        </Modal>
      )}

      {/* DETAILS MODAL */}

      {selectedPayment && (
        <Modal
          title="Payment Details"
          subtitle={selectedPayment.id}
          onClose={() => setSelectedPayment(null)}
        >
          <AmountBanner
            label="Transaction Amount"
            value={currency(selectedPayment.amount)}
          >
            <StatusBadge tone={statusTone[selectedPayment.status]}>
              {selectedPayment.status}
            </StatusBadge>
          </AmountBanner>

          <DetailRows
            rows={[
              ["Party Name", selectedPayment.party],
              ...(phoneOf(selectedPayment.party)
                ? [["Phone", <span className="inline-flex items-center gap-1.5">{phoneOf(selectedPayment.party)}<WhatsAppButton phone={phoneOf(selectedPayment.party)} message={`Hello ${selectedPayment.party},`} /></span>]]
                : []),
              ["Payment Type", selectedPayment.type],
              ["Transaction Type", selectedPayment.transactionType],
              ["Reference", selectedPayment.reference || "—"],
              ["Payment Date", selectedPayment.date],
              ["Payment Method", selectedPayment.method],
              ...(selectedPayment.collectedByName
                ? [
                    ["Customer ID", selectedPayment.customerId ?? "—"],
                    ["Collected By", `${selectedPayment.collectedByName} (staff ID ${selectedPayment.collectedBy})`],
                    ["Collected At", new Date(selectedPayment.collectedAt).toLocaleString("en-IN")],
                    ["Verification", selectedPayment.verificationStatus],
                  ]
                : []),
              ["Notes", selectedPayment.notes || "No notes"],
            ]}
          />

          <div className="mt-5 flex flex-col-reverse gap-2.5 min-[481px]:flex-row min-[481px]:justify-end">
            <button
              className={`${btnSecondary} w-full min-[481px]:w-auto`}
              onClick={() => setSelectedPayment(null)}
            >
              Close
            </button>

            {!selectedPayment.fromExpense && !selectedPayment.locked && (
              <button
                className={`${btnPrimary} w-full min-[481px]:w-auto`}
                onClick={() => openEdit(selectedPayment)}
              >
                <Edit size={15} />
                Edit Payment
              </button>
            )}
          </div>
        </Modal>
      )}
      <SharePrompt data={share} onClose={() => setShare(null)} />
    </div>
  );
}