import { useMemo, useState } from "react";
import {
  Receipt,
  Plus,
  Download,
  Eye,
  X,
  Printer,
  IndianRupee,
  CheckCircle,
  AlertCircle,
} from "lucide-react";

import {
  btnPrimary,
  btnSecondary,
  formInput,
} from "../../components/ui/classes";
import Modal from "../../components/ui/Modal";
import FormGroup from "../../components/ui/FormGroup";
import {
  EmptyState,
  FilterTabs,
  FormActions,
  PageHeader,
  PanelHeading,
  SearchBox,
  StatusBadge,
  SummaryCard,
  SummaryGrid,
  TableWrap,
  Toast,
  TotalBox,
  footerClass,
  pageStack,
  panelClass,
  rowClass,
  tdClass,
  toolbarClass,
} from "../../components/ui/common";

const initialInvoices = [
  {
    id: "RINV-2026-001",
    customer: "Rahul Sharma",
    phone: "9876543210",
    date: "2026-12-18",
    startDate: "2026-12-18",
    endDate: "2026-12-22",
    duration: 4,
    items: [
      {
        name: "LED Projector",
        quantity: 1,
        rate: 1500,
        amount: 6000,
      },
      {
        name: "Wireless Microphone",
        quantity: 2,
        rate: 500,
        amount: 4000,
      },
    ],
    subtotal: 10000,
    discount: 500,
    tax: 1710,
    deposit: 3000,
    total: 14210,
    paid: 10000,
    status: "partial",
  },
  {
    id: "RINV-2026-002",
    customer: "Priya Patil",
    phone: "9876543211",
    date: "2026-12-17",
    startDate: "2026-12-17",
    endDate: "2026-12-20",
    duration: 3,
    items: [
      {
        name: "Office Chair",
        quantity: 4,
        rate: 300,
        amount: 3600,
      },
    ],
    subtotal: 3600,
    discount: 0,
    tax: 648,
    deposit: 1000,
    total: 5248,
    paid: 5248,
    status: "paid",
  },
  {
    id: "RINV-2026-003",
    customer: "Amit Deshmukh",
    phone: "9876543212",
    date: "2026-12-16",
    startDate: "2026-12-16",
    endDate: "2026-12-25",
    duration: 9,
    items: [
      {
        name: "Cordless Drill",
        quantity: 2,
        rate: 450,
        amount: 8100,
      },
    ],
    subtotal: 8100,
    discount: 0,
    tax: 1458,
    deposit: 2000,
    total: 11558,
    paid: 0,
    status: "pending",
  },
];

const currency = (amount) =>
  `₹${Number(amount || 0).toLocaleString("en-IN", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;

const emptyItem = {
  name: "",
  quantity: 1,
  rate: 0,
};

export default function RentalBilling() {
  const [invoices, setInvoices] = useState(initialInvoices);
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState("all");

  const [showCreate, setShowCreate] = useState(false);
  const [selectedInvoice, setSelectedInvoice] = useState(null);
  const [toast, setToast] = useState("");

  const [form, setForm] = useState({
    customer: "",
    phone: "",
    date: new Date().toISOString().slice(0, 10),
    startDate: new Date().toISOString().slice(0, 10),
    endDate: "",
    duration: 1,
    items: [{ ...emptyItem }],
    discount: 0,
    taxRate: 18,
    deposit: 0,
    paid: 0,
  });

  const notify = (message) => {
    setToast(message);
    setTimeout(() => setToast(""), 2500);
  };

  const subtotal = form.items.reduce(
    (sum, item) =>
      sum +
      Number(item.quantity || 0) *
      Number(item.rate || 0) *
      Number(form.duration || 0),
    0
  );

  const discount = Math.min(
    subtotal,
    Math.max(0, Number(form.discount || 0))
  );

  const taxableAmount = Math.max(0, subtotal - discount);

  const tax = taxableAmount * (Number(form.taxRate || 0) / 100);

  const rentalCharges = taxableAmount + tax;

  const total = rentalCharges + Number(form.deposit || 0);

  const paid = Math.min(total, Math.max(0, Number(form.paid || 0)));

  const balance = Math.max(0, total - paid);

  const filteredInvoices = useMemo(() => {
    return invoices.filter((invoice) => {
      const searchText = search.toLowerCase();

      const matchesSearch =
        invoice.id.toLowerCase().includes(searchText) ||
        invoice.customer.toLowerCase().includes(searchText) ||
        invoice.phone.includes(searchText);

      const matchesFilter =
        filter === "all" || invoice.status === filter;

      return matchesSearch && matchesFilter;
    });
  }, [invoices, search, filter]);

  const totalBilled = invoices.reduce(
    (sum, invoice) => sum + invoice.total,
    0
  );

  const totalCollected = invoices.reduce(
    (sum, invoice) => sum + invoice.paid,
    0
  );

  const totalDue = totalBilled - totalCollected;

  const addItem = () => {
    setForm((previous) => ({
      ...previous,
      items: [...previous.items, { ...emptyItem }],
    }));
  };

  const updateItem = (index, field, value) => {
    setForm((previous) => ({
      ...previous,
      items: previous.items.map((item, itemIndex) =>
        itemIndex === index
          ? { ...item, [field]: value }
          : item
      ),
    }));
  };

  const removeItem = (index) => {
    if (form.items.length === 1) {
      notify("At least one rental item is required.");
      return;
    }

    setForm((previous) => ({
      ...previous,
      items: previous.items.filter(
        (_, itemIndex) => itemIndex !== index
      ),
    }));
  };

  const openCreate = () => {
    setForm({
      customer: "",
      phone: "",
      date: new Date().toISOString().slice(0, 10),
      startDate: new Date().toISOString().slice(0, 10),
      endDate: "",
      duration: 1,
      items: [{ ...emptyItem }],
      discount: 0,
      taxRate: 18,
      deposit: 0,
      paid: 0,
    });

    setShowCreate(true);
  };

  const createInvoice = (event) => {
    event.preventDefault();

    if (!form.customer.trim() || !form.phone.trim()) {
      notify("Customer name and phone are required.");
      return;
    }

    if (!form.endDate || form.endDate < form.startDate) {
      notify("Please select a valid rental return date.");
      return;
    }

    if (
      form.items.some(
        (item) =>
          !item.name.trim() ||
          Number(item.quantity) <= 0 ||
          Number(item.rate) < 0
      )
    ) {
      notify("Please enter valid rental items.");
      return;
    }

    if (!/^[0-9+\-\s()]{7,18}$/.test(form.phone.trim())) {
      notify("Enter a valid customer phone number.");
      return;
    }

    if (
      Number(form.deposit) < 0 ||
      Number(form.discount) < 0 ||
      Number(form.paid) < 0 ||
      Number(form.taxRate) < 0
    ) {
      notify("Amounts cannot be negative.");
      return;
    }

    const invoiceStatus =
      paid >= total ? "paid" : paid > 0 ? "partial" : "pending";

    const newInvoice = {
      id: `RINV-${Date.now()}`,
      customer: form.customer.trim(),
      phone: form.phone.trim(),
      date: form.date,
      startDate: form.startDate,
      endDate: form.endDate,
      duration: Number(form.duration),
      items: form.items.map((item) => ({
        name: item.name,
        quantity: Number(item.quantity),
        rate: Number(item.rate),
        amount:
          Number(item.quantity) *
          Number(item.rate) *
          Number(form.duration),
      })),
      subtotal,
      discount,
      tax,
      deposit: Number(form.deposit),
      total,
      paid,
      status: invoiceStatus,
    };

    setInvoices((previous) => [newInvoice, ...previous]);
    setShowCreate(false);
    notify("Rental invoice created successfully.");
  };

  const exportCSV = () => {
    const headers = [
      "Invoice ID",
      "Customer",
      "Phone",
      "Invoice Date",
      "Start Date",
      "Return Date",
      "Duration",
      "Subtotal",
      "Discount",
      "Tax",
      "Security Deposit",
      "Total",
      "Paid",
      "Balance",
      "Status",
    ];

    const rows = filteredInvoices.map((invoice) => [
      invoice.id,
      invoice.customer,
      invoice.phone,
      invoice.date,
      invoice.startDate,
      invoice.endDate,
      invoice.duration,
      invoice.subtotal,
      invoice.discount,
      invoice.tax,
      invoice.deposit,
      invoice.total,
      invoice.paid,
      invoice.total - invoice.paid,
      invoice.status,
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
    link.download = "rental-invoices.csv";
    link.click();

    URL.revokeObjectURL(url);
    notify("Rental invoice report exported.");
  };

  const printInvoice = (invoice) => {
    const printWindow = window.open("", "_blank");

    if (!printWindow) {
      notify("Please allow pop-ups to print the invoice.");
      return;
    }

    const itemRows = invoice.items
      .map(
        (item) => `
          <tr>
            <td>${item.name}</td>
            <td>${item.quantity}</td>
            <td>${currency(item.rate)}</td>
            <td>${currency(item.amount)}</td>
          </tr>
        `
      )
      .join("");

    printWindow.document.write(`
      <!DOCTYPE html>
      <html>
        <head>
          <title>${invoice.id}</title>
          <style>
            body {
              font-family: Arial, sans-serif;
              padding: 35px;
              color: #26292e;
            }
            h1 { margin-bottom: 5px; }
            .muted { color: #777; }
            .details {
              display: flex;
              justify-content: space-between;
              margin: 30px 0;
            }
            table {
              width: 100%;
              border-collapse: collapse;
              margin-top: 25px;
            }
            th, td {
              padding: 12px;
              border-bottom: 1px solid #ddd;
              text-align: left;
            }
            th { background: #f3f2ee; }
            .totals {
              width: 340px;
              margin: 25px 0 0 auto;
            }
            .totals div {
              display: flex;
              justify-content: space-between;
              padding: 7px 0;
            }
            .grand {
              font-weight: bold;
              border-top: 2px solid #26292e;
            }
          </style>
        </head>
        <body>
          <h1>RENTAL INVOICE</h1>
          <p class="muted">Invoice: ${invoice.id}</p>

          <div class="details">
            <div>
              <strong>Customer</strong>
              <p>${invoice.customer}</p>
              <p>${invoice.phone}</p>
            </div>

            <div>
              <strong>Invoice Date</strong>
              <p>${invoice.date}</p>
              <strong>Rental Period</strong>
              <p>${invoice.startDate} to ${invoice.endDate}</p>
              <p>Duration: ${invoice.duration} days</p>
            </div>
          </div>

          <table>
            <thead>
              <tr>
                <th>Rental Item</th>
                <th>Qty</th>
                <th>Daily Rate</th>
                <th>Amount</th>
              </tr>
            </thead>
            <tbody>${itemRows}</tbody>
          </table>

          <div class="totals">
            <div><span>Subtotal</span><strong>${currency(invoice.subtotal)}</strong></div>
            <div><span>Discount</span><strong>${currency(invoice.discount)}</strong></div>
            <div><span>Tax</span><strong>${currency(invoice.tax)}</strong></div>
            <div><span>Security Deposit</span><strong>${currency(invoice.deposit)}</strong></div>
            <div class="grand"><span>Total</span><strong>${currency(invoice.total)}</strong></div>
            <div><span>Paid</span><strong>${currency(invoice.paid)}</strong></div>
            <div><span>Balance</span><strong>${currency(invoice.total - invoice.paid)}</strong></div>
          </div>

          <p style="margin-top:45px;text-align:center">
            Thank you for your business!
          </p>

          <script>
            window.onload = () => window.print();
          </script>
        </body>
      </html>
    `);

    printWindow.document.close();
  };

  const setField = (field) => (event) =>
    setForm((current) => ({ ...current, [field]: event.target.value }));

  const statusTone = { paid: "green", partial: "amber", pending: "red" };

  return (
    <div className={pageStack}>
      <Toast message={toast} />

      {/* HEADER */}

      <PageHeader
        title="Rental Billing"
        subtitle="Manage rental invoices, deposits and customer payments."
      >
        <button className={btnSecondary} onClick={exportCSV}>
          <Download size={16} />
          Export
        </button>

        <button className={btnPrimary} onClick={openCreate}>
          <Plus size={16} />
          Create Rental Invoice
        </button>
      </PageHeader>

      {/* SUMMARY CARDS */}

      <SummaryGrid>
        <SummaryCard
          icon={Receipt}
          tone="blue"
          label="Total Rental Invoices"
          value={invoices.length}
        />
        <SummaryCard
          icon={IndianRupee}
          tone="blue"
          label="Total Billed"
          value={currency(totalBilled)}
        />
        <SummaryCard
          icon={CheckCircle}
          tone="green"
          label="Collected"
          value={currency(totalCollected)}
        />
        <SummaryCard
          icon={AlertCircle}
          tone="red"
          label="Outstanding"
          value={currency(totalDue)}
        />
      </SummaryGrid>

      {/* INVOICE TABLE */}

      <section className={panelClass}>
        <PanelHeading
          title="Rental Invoices"
          subtitle="View and manage rental billing records."
        />

        <div className={toolbarClass}>
          <SearchBox
            value={search}
            onChange={setSearch}
            placeholder="Search invoice or customer..."
            width={280}
          />

          <FilterTabs
            items={[
              { label: "All", value: "all" },
              { label: "Paid", value: "paid" },
              { label: "Partial", value: "partial" },
              { label: "Pending", value: "pending" },
            ]}
            value={filter}
            onChange={setFilter}
          />
        </div>

        <TableWrap
          minWidth={1000}
          headings={[
            "Invoice",
            "Customer",
            "Rental Period",
            "Duration",
            "Total",
            "Paid",
            "Balance",
            "Status",
            "Actions",
          ]}
        >
          {filteredInvoices.map((invoice) => (
            <tr key={invoice.id} className={rowClass}>
              <td className={`${tdClass} font-bold text-blue-600`}>
                {invoice.id}
              </td>
              <td className={`${tdClass} font-semibold text-slate-800`}>
                {invoice.customer}
              </td>
              <td className={tdClass}>
                <div className="flex flex-col gap-[3px] text-slate-600">
                  <span>{invoice.startDate}</span>
                  <span className="text-[11px] text-slate-400">
                    to {invoice.endDate}
                  </span>
                </div>
              </td>
              <td className={`${tdClass} text-slate-600`}>
                {invoice.duration} days
              </td>
              <td className={`${tdClass} font-bold text-slate-800`}>
                {currency(invoice.total)}
              </td>
              <td className={`${tdClass} font-semibold text-green-600`}>
                {currency(invoice.paid)}
              </td>
              <td className={`${tdClass} font-semibold text-red-600`}>
                {currency(invoice.total - invoice.paid)}
              </td>
              <td className={tdClass}>
                <StatusBadge tone={statusTone[invoice.status] || "slate"}>
                  <span className="capitalize">{invoice.status}</span>
                </StatusBadge>
              </td>
              <td className={tdClass}>
                <button
                  className="inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-md border-0 bg-blue-50 px-3 text-[11px] font-semibold text-blue-600 transition duration-200 hover:bg-blue-600 hover:text-white"
                  onClick={() => setSelectedInvoice(invoice)}
                >
                  <Eye size={15} />
                  View
                </button>
              </td>
            </tr>
          ))}
        </TableWrap>

        {filteredInvoices.length === 0 && (
          <EmptyState
            icon={Receipt}
            title="No rental invoices found"
            text="Try changing your search or filter."
          />
        )}

        <div className={footerClass}>
          Showing {filteredInvoices.length} of {invoices.length} invoices
        </div>
      </section>

      {/* CREATE INVOICE MODAL */}

      {showCreate && (
        <Modal
          title="Create Rental Invoice"
          subtitle="Enter rental and billing details."
          size="lg"
          closeOnBackdrop={false}
          onClose={() => setShowCreate(false)}
        >
          <form
            className="grid grid-cols-1 gap-4 min-[481px]:grid-cols-2"
            onSubmit={createInvoice}
          >
            <FormGroup label="Customer Name *">
              <input
                required
                value={form.customer}
                onChange={setField("customer")}
                placeholder="Customer name"
                className={formInput}
              />
            </FormGroup>

            <FormGroup label="Phone Number *">
              <input
                required
                value={form.phone}
                onChange={setField("phone")}
                placeholder="Phone number"
                className={formInput}
              />
            </FormGroup>

            <FormGroup label="Invoice Date">
              <input
                required
                type="date"
                value={form.date}
                onChange={setField("date")}
                className={formInput}
              />
            </FormGroup>

            <FormGroup label="Rental Start Date *">
              <input
                required
                type="date"
                value={form.startDate}
                onChange={setField("startDate")}
                className={formInput}
              />
            </FormGroup>

            <FormGroup label="Expected Return Date *">
              <input
                required
                type="date"
                min={form.startDate}
                value={form.endDate}
                onChange={setField("endDate")}
                className={formInput}
              />
            </FormGroup>

            <FormGroup label="Rental Duration (Days)">
              <input
                required
                type="number"
                min="1"
                value={form.duration}
                onChange={setField("duration")}
                className={formInput}
              />
            </FormGroup>

            {/* ITEMS */}

            <div className="col-span-full mt-1 flex items-center justify-between">
              <h3 className="text-[13px] font-semibold text-slate-800">
                Rental Items
              </h3>

              <button
                type="button"
                className={`${btnSecondary} min-h-8 px-3`}
                onClick={addItem}
              >
                <Plus size={14} />
                Add Item
              </button>
            </div>

            <div className="col-span-full flex flex-col gap-3">
              {form.items.map((item, index) => (
                <div
                  key={index}
                  className="grid grid-cols-2 items-end gap-3 rounded-lg border border-slate-200 bg-slate-50 p-3 min-[701px]:grid-cols-[2fr_90px_120px_110px_36px]"
                >
                  <div className="col-span-2 min-[701px]:col-span-1">
                    <FormGroup label="Product / Equipment">
                      <input
                        required
                        value={item.name}
                        onChange={(event) =>
                          updateItem(index, "name", event.target.value)
                        }
                        placeholder="Enter product"
                        className={formInput}
                      />
                    </FormGroup>
                  </div>

                  <FormGroup label="Quantity">
                    <input
                      required
                      type="number"
                      min="1"
                      value={item.quantity}
                      onChange={(event) =>
                        updateItem(index, "quantity", event.target.value)
                      }
                      className={formInput}
                    />
                  </FormGroup>

                  <FormGroup label="Daily Rate (₹)">
                    <input
                      required
                      type="number"
                      min="0"
                      step="0.01"
                      value={item.rate}
                      onChange={(event) =>
                        updateItem(index, "rate", event.target.value)
                      }
                      className={formInput}
                    />
                  </FormGroup>

                  <div className="flex flex-col gap-[7px]">
                    <span className="text-[11px] font-semibold text-slate-700">
                      Amount
                    </span>
                    <strong className="flex h-10 items-center text-[13px] font-bold text-slate-800">
                      {currency(
                        Number(item.quantity || 0) *
                          Number(item.rate || 0) *
                          Number(form.duration || 0)
                      )}
                    </strong>
                  </div>

                  <button
                    type="button"
                    title="Remove item"
                    className="flex size-9 cursor-pointer items-center justify-center justify-self-end rounded-md border-0 bg-red-50 text-red-600 transition duration-200 hover:bg-red-600 hover:text-white"
                    onClick={() => removeItem(index)}
                  >
                    <X size={16} />
                  </button>
                </div>
              ))}
            </div>

            {/* CALCULATION */}

            <div className="col-span-full grid grid-cols-1 gap-4 min-[481px]:grid-cols-2 min-[901px]:grid-cols-4">
              <FormGroup label="Discount (₹)">
                <input
                  type="number"
                  min="0"
                  value={form.discount}
                  onChange={setField("discount")}
                  className={formInput}
                />
              </FormGroup>

              <FormGroup label="Tax Rate (%)">
                <input
                  type="number"
                  min="0"
                  max="100"
                  value={form.taxRate}
                  onChange={setField("taxRate")}
                  className={formInput}
                />
              </FormGroup>

              <FormGroup label="Security Deposit (₹)">
                <input
                  type="number"
                  min="0"
                  value={form.deposit}
                  onChange={setField("deposit")}
                  className={formInput}
                />
              </FormGroup>

              <FormGroup label="Amount Paid (₹)">
                <input
                  type="number"
                  min="0"
                  value={form.paid}
                  onChange={setField("paid")}
                  className={formInput}
                />
              </FormGroup>
            </div>

            <TotalBox
              rows={[
                ["Rental Subtotal", currency(subtotal)],
                ["Discount", `- ${currency(discount)}`],
                ["Tax", currency(tax)],
                ["Security Deposit", currency(form.deposit)],
                ["Grand Total", currency(total), { strong: true }],
                ["Balance Due", currency(balance), { tone: "red" }],
              ]}
            />

            <FormActions
              onCancel={() => setShowCreate(false)}
              submitLabel="Create Rental Invoice"
            />
          </form>
        </Modal>
      )}

      {/* INVOICE DETAILS MODAL */}

      {selectedInvoice && (
        <Modal
          title="Rental Invoice Details"
          subtitle={selectedInvoice.id}
          size="lg"
          onClose={() => setSelectedInvoice(null)}
        >
          <div className="mb-4 grid grid-cols-2 gap-3 rounded-lg border border-slate-200 bg-slate-50 p-4 min-[481px]:grid-cols-3">
            {[
              ["Customer", selectedInvoice.customer],
              ["Phone", selectedInvoice.phone],
              ["Invoice Date", selectedInvoice.date],
              ["Rental Start", selectedInvoice.startDate],
              ["Expected Return", selectedInvoice.endDate],
              ["Duration", `${selectedInvoice.duration} days`],
            ].map(([label, value]) => (
              <div key={label} className="flex flex-col gap-1.5">
                <span className="text-[11px] text-slate-500">{label}</span>
                <strong className="text-[13px] font-semibold text-slate-800">
                  {value}
                </strong>
              </div>
            ))}
          </div>

          <div className="mb-4">
            <h3 className="mb-2 text-[13px] font-semibold text-slate-800">
              Rental Items
            </h3>

            <div className="rounded-lg border border-slate-200">
              {selectedInvoice.items.map((item, index) => (
                <div
                  key={index}
                  className="flex items-center justify-between gap-4 border-b border-slate-100 px-4 py-3 last:border-b-0"
                >
                  <div className="flex flex-col gap-1">
                    <strong className="text-[13px] font-semibold text-slate-800">
                      {item.name}
                    </strong>
                    <span className="text-[11px] text-slate-500">
                      {item.quantity} × {currency(item.rate)} ×{" "}
                      {selectedInvoice.duration} days
                    </span>
                  </div>

                  <strong className="text-[13px] font-bold text-slate-800">
                    {currency(item.amount)}
                  </strong>
                </div>
              ))}
            </div>
          </div>

          <div className="grid">
            <TotalBox
              rows={[
                ["Subtotal", currency(selectedInvoice.subtotal)],
                ["Discount", `- ${currency(selectedInvoice.discount)}`],
                ["Tax", currency(selectedInvoice.tax)],
                ["Security Deposit", currency(selectedInvoice.deposit)],
                ["Total", currency(selectedInvoice.total), { strong: true }],
                ["Paid", currency(selectedInvoice.paid)],
                [
                  "Balance Due",
                  currency(selectedInvoice.total - selectedInvoice.paid),
                  { tone: "red" },
                ],
              ]}
            />
          </div>

          <div className="mt-5 flex flex-col-reverse gap-2.5 min-[481px]:flex-row min-[481px]:justify-end">
            <button
              className={`${btnSecondary} w-full min-[481px]:w-auto`}
              onClick={() => setSelectedInvoice(null)}
            >
              Close
            </button>

            <button
              className={`${btnPrimary} w-full min-[481px]:w-auto`}
              onClick={() => printInvoice(selectedInvoice)}
            >
              <Printer size={16} />
              Print Invoice
            </button>
          </div>
        </Modal>
      )}
    </div>
  );
}