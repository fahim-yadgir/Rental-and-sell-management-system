import PartialReturn from "../../components/ui/PartialReturn";
import { useLocation } from "react-router-dom";
import { billMessage } from "../../utils/billMessage";
import { useServerSales } from "../../data/serverSales";
import { currency, round2, escapeHtml } from "../../utils/format";
import { useAuth } from "../../context/AuthContext";
import { useCan } from "../../data/useCan";
import { useShopSettings } from "../../data/serverShop";
import CollectedPayments from "../../components/ui/CollectedPayments";
import { askConfirm } from "../../components/ui/Confirm";
import SharePrompt from "../../components/ui/SharePrompt";
import { saleMessage, paymentMessage } from "../../data/messages";
import { useEffect, useMemo, useState } from "react";
import { downloadInvoice, shareInvoice } from "../../data/invoicePdf";
import { PAGE_SIZE } from "../../data/serverSales";
import DateFilter, { emptyDateFilter, inDateRange } from "../../components/ui/DateFilter";
import PaymentMethodFilter from "../../components/ui/PaymentMethodFilter";
import WhatsAppButton from "../../components/ui/WhatsAppButton";
import {
  Receipt,
  Plus,
  Download,
  Eye,
  Trash2,
  Printer,
  CheckCircle,
  AlertCircle,
  ShoppingCart,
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
  iconButtonHover,
  pageStack,
  panelClass,
  rowClass,
  tdClass,
  toolbarClass,
} from "../../components/ui/common";
import { Pencil as EditIcon, Ban as CancelIcon, Trash2 as DeleteIcon } from "lucide-react";
import { useStored } from "../../data/store";
import { defaultSettings, initialSales, initialRentals, initialProducts, initialCustomers, initialPayments } from "../../data/sampleData";
import { billHeader, useAddPayment, rentedUnits, useAddContact } from "../../data/shop";

const emptyItem = {
  productId: "",
  name: "",
  quantity: 1,
  price: 0,
};

const emptyForm = () => ({
  customer: "",
  phone: "",
  date: new Date().toLocaleDateString("en-CA"),
  items: [{ ...emptyItem }],
  discount: 0,
  taxRate: 18,
  paid: 0,
});

const formatDate = (date) =>
  date ? new Date(`${date}T00:00:00`).toLocaleDateString("en-IN") : "—";

const statusFor = (total, paid) =>
  paid >= total ? "paid" : paid > 0 ? "partial" : "pending";

// The chosen dates as start and end times, for the server
const timeRange = ({ range, from, to }) => {
  const at = (date, time) => new Date(`${date}T${time}`).getTime();
  const day = (daysAgo = 0) => new Date(Date.now() - daysAgo * 86_400_000).toLocaleDateString("en-CA");
  const [start, end] = {
    today: [day(), day()], week: [day(6), day()], month: [`${day().slice(0, 7)}-01`, day()], custom: [from, to],
  }[range] ?? [];
  return { from: start ? at(start, "00:00:00") : undefined, to: end ? at(end, "23:59:59.999") : undefined };
};

const itemCount = (sale) =>
  sale.items.reduce((sum, item) => sum + Number(item.quantity || 0), 0);

const statusTone = {
  paid: "green",
  partial: "amber",
  pending: "red",
  cancelled: "slate",
};

export default function Sales() {
  // One page for owner and staff: staff are limited by their permissions
  const isOwner = useAuth().user?.role !== "staff";
  const can = useCan();
  const maySell = can("sales", "create");
  const mayCollect = can("sales", "collectPayment");
  const addCustomer = useAddContact("customers");
  const addPayment = useAddPayment();
  const [localSales, setSales] = useStored("sales", initialSales);
  const [toast, setToast] = useState("");
  // Signed-in owners use the backend; other sessions keep browser storage
  const [search, setSearch] = useState("");
  const [dateFilter, setDateFilter] = useState(emptyDateFilter);
  const [filter, setFilter] = useState("all");
  const [page, setPage] = useState(0);
  const server = useServerSales(setToast, statusFor, { search, status: filter, page, ...timeRange(dateFilter) });
  // A bill needs a product list, so creating one also needs product access
  const mayCreate = maySell && server.mayViewProducts !== false;
  const sales = server.active ? server.sales : localSales;
  // Same key as the Products page, so stock stays in step
  const [localProducts, setProducts] = useStored("products", initialProducts, "rent-sell-products-v1");
  const products = server.active ? server.products : localProducts;
  const [localCustomers] = useStored("customers", initialCustomers);
  const customers = server.active ? server.customers : localCustomers;
  const sellable = products.filter((p) => p.type !== "Rent");
  const [localRentals] = useStored("rentals", initialRentals);
  const rentals = server.active ? [] : localRentals; // the server guards booked stock
  const today = new Date().toLocaleDateString("en-CA");
  // Stock minus units that are out, or booked, for rent
  const [editingId, setEditingId] = useState(null);
  const [localPayments, setPayments] = useStored("payments", initialPayments);
  const payments = server.active ? server.payments : localPayments;
  const editing = sales.find((s) => s.id === editingId) || null;
  // Units of a product on a sale, which go back to stock if it is changed
  const unitsOn = (sale, id) =>
    (sale?.items ?? [])
      .filter((item) => item.productId === id)
      .reduce((sum, item) => sum + Number(item.quantity), 0);
  const canSell = (p) =>
    Math.max(0, p.quantity - rentedUnits(rentals, p.id, today, "9999-12-31", today)) +
    unitsOn(editing, p.id);
  const [savedSettings, setSettings] = useStored("settings", defaultSettings);
  const settings = useShopSettings(savedSettings);
  const [methodFilter, setMethodFilter] = useState("all");

  const [showCreate, setShowCreate] = useState(false);
  const [selectedId, setSelectedId] = useState(null);
  const [payAmount, setPayAmount] = useState("");
  const [payMethod, setPayMethod] = useState("Cash");
  const [cashPart, setCashPart] = useState("");
  // Payment choice on the create form
  const [newMethod, setNewMethod] = useState("Cash");
  const [newCash, setNewCash] = useState("");

  const [form, setForm] = useState(emptyForm);
  const [share, setShare] = useState(null);

  const selectedSale = sales.find((sale) => sale.id === selectedId) || null;

  // Only sales made in the app are linked to stock
  const canCancel =
    selectedSale &&
    selectedSale.status !== "cancelled" &&
    selectedSale.items.every((item) => item.productId);

  const deleteSale = async (sale) => {
    if (!await askConfirm(`Delete ${sale.id}? Its payment entries are removed too. This cannot be undone.`)) return;
    if (sale.status !== "cancelled") {
      setProducts((previous) =>
        previous.map((p) => ({ ...p, quantity: p.quantity + unitsOn(sale, p.id) }))
      );
    }
    setPayments((previous) => previous.filter((x) => x.reference !== sale.id));
    setSales((previous) => previous.filter((s) => s.id !== sale.id));
    setSelectedId(null);
    return true;
  };

  const cancelSale = async (sale) => {
    const refund = sale.paid > 0 ? ` Record a refund of ₹${sale.paid} to ${sale.customer}.` : "";
    if (!await askConfirm(`Cancel ${sale.id}? Stock will be returned.${refund}`)) return;

    if (server.active) {
      try {
        await server.cancel(sale);
        notify("Sale cancelled.");
        return true;
      } catch (error) {
        notify(error.message);
        return;
      }
    }

    setSales((previous) =>
      previous.map((s) => (s.id === sale.id ? { ...s, status: "cancelled" } : s))
    );
    setProducts((previous) =>
      previous.map((p) => ({
        ...p,
        quantity:
          p.quantity +
          sale.items
            .filter((item) => item.productId === p.id)
            .reduce((sum, item) => sum + Number(item.quantity), 0),
      }))
    );
    addPayment({
      party: sale.customer,
      reference: sale.id,
      transactionType: "Sales",
      type: "Refund",
      amount: sale.paid,
      notes: "Sale cancelled",
    });
    return true;
  };

  const notify = (message) => {
    setToast(message);
    setTimeout(() => setToast(""), 2500);
  };

  /* ---------- create-form totals ---------- */

  const subtotal = round2(
    form.items.reduce(
      (sum, item) =>
        sum + Number(item.quantity || 0) * Number(item.price || 0),
      0
    )
  );

  const discount = Math.min(
    subtotal,
    Math.max(0, Number(form.discount || 0))
  );

  const taxableAmount = Math.max(0, subtotal - discount);
  const rate = Number(form.taxRate || 0);
  const tax = round2((taxableAmount * rate) / (form.taxIncluded ? 100 + rate : 100));
  const total = round2(taxableAmount + (form.taxIncluded ? 0 : tax));
  const paid = Math.min(total, Math.max(0, Number(form.paid || 0)));
  const balance = Math.max(0, round2(total - paid));

  /* ---------- list + summary ---------- */

  const filteredSales = useMemo(() => {
    const query = search.toLowerCase();

    return sales.filter((sale) => {
      const matchesSearch =
        sale.id.toLowerCase().includes(query) ||
        sale.customer.toLowerCase().includes(query) ||
        sale.phone.includes(query);

      const matchesFilter = filter === "all" || sale.status === filter;

      return matchesSearch && matchesFilter && inDateRange(sale.date, dateFilter);
    });
  }, [sales, search, filter, dateFilter]);

  // Cancelled invoices do not count towards totals.
  const datedSales = sales.filter((sale) => inDateRange(sale.date, dateFilter));
  const liveSales = datedSales.filter((sale) => sale.status !== "cancelled");

  const totalBilled = liveSales.reduce((sum, sale) => sum + sale.total, 0);
  const totalCollected = methodFilter === "all"
    ? liveSales.reduce((sum, sale) => sum + sale.paid, 0)
    : payments.filter((payment) => liveSales.some((sale) => sale.id === payment.reference) && payment.type === "Customer Payment" && payment.status === "Completed" && payment.method === methodFilter)
        .reduce((sum, payment) => sum + Number(payment.amount || 0), 0);
  const totalDue = round2(totalBilled - liveSales.reduce((sum, sale) => sum + sale.paid, 0));
  const paidCount = datedSales.filter((sale) => sale.status === "paid").length;

  // With the backend, the list is already filtered and the totals come from SQL
  const totals = server.active ? server.summary : null;
  const shown = server.active ? sales : filteredSales;
  const money = (paise = 0) => paise / 100;
  const methodKey = { Cash: "cash", Online: "online", UPI: "upi", Card: "card", "Bank Transfer": "bank" }[methodFilter];
  const billed = totals ? money(totals.billedPaise) : totalBilled;
  const collected = totals ? money(methodFilter === "all" ? totals.paidPaise : totals.methods[methodKey]) : totalCollected;
  const due = totals ? money(totals.billedPaise - totals.paidPaise) : totalDue;
  const activeCount = totals ? totals.active : liveSales.length;
  const billCount = totals ? totals.bills : datedSales.length;
  const pages = Math.max(1, Math.ceil((totals?.matched ?? 0) / PAGE_SIZE));
  useEffect(() => setPage(0), [search, filter, dateFilter]);

  /* ---------- form items ---------- */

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
        itemIndex === index ? { ...item, [field]: value } : item
      ),
    }));
  };

  // Picking a product fills in its name and selling price
  const chooseProduct = (index, productId) => {
    const product = products.find((p) => p.id === productId);
    setForm((previous) => ({
      ...previous,
      items: previous.items.map((item, i) =>
        i === index
          ? { ...item, productId, name: product?.name ?? "", price: product?.sellingPrice ?? 0 }
          : item
      ),
    }));
  };

  // Picking a saved customer fills in their phone number
  const chooseCustomer = (event) => {
    const name = event.target.value;
    const match = customers.find((c) => c.name === name);
    setForm((previous) => ({ ...previous, customer: name, phone: match?.phone ?? previous.phone }));
  };

  const removeItem = (index) => {
    if (form.items.length === 1) {
      notify("At least one item is required.");
      return;
    }

    setForm((previous) => ({
      ...previous,
      items: previous.items.filter((_, itemIndex) => itemIndex !== index),
    }));
  };

  const openCreate = () => {
    setNewMethod("Cash");
    setNewCash("");
    const { enabled, gstRate, pricesIncludeTax } = server.active && !isOwner
      ? { enabled: server.tax?.enabled, gstRate: (server.tax?.rateBp ?? 0) / 100, pricesIncludeTax: server.tax?.included }
      : settings.tax;
    setForm({ ...emptyForm(), taxRate: enabled ? Number(gstRate) || 0 : 0, taxIncluded: !!pricesIncludeTax });
    setEditingId(null);
    setShowCreate(true);
  };

  // The + button on phones opens the new form straight away
  const createRequest = useLocation().state?.create;
  const taxReady = !server.active || isOwner || !!server.tax;
  useEffect(() => {
    if (createRequest && taxReady) openCreate();
  }, [createRequest, taxReady]);

  const openEdit = (sale) => {
    setForm({
      ...emptyForm(),
      customer: sale.customer,
      phone: sale.phone,
      date: sale.date,
      items: sale.items.map((item) => ({ ...item })),
      discount: sale.discount,
      taxIncluded: !!sale.taxIncluded,
      taxRate:
        sale.subtotal > sale.discount
          ? Math.round((sale.tax / (sale.subtotal - sale.discount)) * 10000) / 100
          : 0,
      paid: sale.paid,
    });
    setEditingId(sale.id);
    setShowCreate(true);
  };

  const createSale = async (event) => {
    event.preventDefault();
    if (!mayCreate || (!mayCollect && Number(form.paid) > 0)) {
      notify("You do not have permission for this.");
      return;
    }

    if (!form.customer.trim() || !form.phone.trim()) {
      notify("Customer name and phone are required.");
      return;
    }

    if (
      form.items.some(
        (item) =>
          !item.name.trim() ||
          Number(item.quantity) <= 0 ||
          Number(item.price) < 0
      )
    ) {
      notify("Please enter valid invoice items.");
      return;
    }

    if (!/^[0-9+\-\s()]{7,18}$/.test(form.phone.trim())) {
      notify("Enter a valid customer phone number.");
      return;
    }

    // Total per product, in case it was added on two lines
    const sold = {};
    form.items.forEach((item) => {
      sold[item.productId] = (sold[item.productId] || 0) + Number(item.quantity);
    });

    for (const [id, quantity] of Object.entries(sold)) {
      const product = products.find((p) => p.id === id);
      if (!product || quantity > canSell(product)) {
        notify(product ? `Only ${canSell(product)} of ${product.name} available to sell.` : "Choose a product for each item.");
        return;
      }
    }

    if (editing) {
      if (total < editing.paid) {
        notify(`The customer has already paid ₹${editing.paid}. The total cannot be lower.`);
        return;
      }
      const updated = {
        ...editing,
        customer: form.customer.trim(),
        phone: form.phone.trim(),
        date: form.date,
        items: form.items.map((item) => ({
          ...item,
          quantity: Number(item.quantity),
          price: Number(item.price),
        })),
        subtotal,
        discount,
        tax,
        taxIncluded: !!form.taxIncluded,
        total,
        status: statusFor(total, editing.paid),
      };
      if (!(await askConfirm(`Save changes to ${updated.id}?`))) return;

      setSales((previous) => previous.map((s) => (s.id === updated.id ? updated : s)));
      setProducts((previous) =>
        previous.map((p) => ({
          ...p,
          quantity: p.quantity + unitsOn(editing, p.id) - (sold[p.id] || 0),
        }))
      );
      setPayments((previous) =>
        previous.map((x) => (x.reference === updated.id ? { ...x, party: updated.customer } : x))
      );
      addCustomer(updated.customer, updated.phone);
      setShowCreate(false);
      setEditingId(null);
      setShare(saleMessage(updated, "Updated invoice"));
      notify("Sale updated.");
      return;
    }

    const split = newMethod === "Cash + Online" && paid > 0;
    const cashNow = round2(newCash);
    if (split && !(cashNow > 0 && cashNow < paid)) {
      notify("Cash amount must be more than 0 and less than the amount paid.");
      return;
    }

    if (server.active) {
      const changed = form.items.find((item) => Number(item.price) !== products.find((p) => p.id === item.productId)?.sellingPrice);
      if (changed) return notify("Change the selling price on the Products page first.");
      if (form.date !== today) return notify("Online bills are saved with today's date.");
      if (!/^[6-9]\d{9}$/.test(form.phone.replace(/\D/g, "").slice(-10))) return notify("Enter a 10-digit mobile number.");
      if (!(await askConfirm(`Create sale for ₹${total}?`))) return;
      try {
        const number = await server.create({ ...form, customer: form.customer.trim(), paid, method: newMethod, cashPart: cashNow });
        setShowCreate(false);
        setPage(0);
        notify(`Sale ${number} created.`);
      } catch (error) {
        notify(error.message);
      }
      return;
    }

    // Next number from Settings, skipping any already used
    let number = Number(settings.invoice.nextNumber) || 1;
    const invoiceId = () => `${settings.invoice.prefix}-${number}`;
    while (sales.some((s) => s.id === invoiceId())) number += 1;

    const newSale = {
      id: invoiceId(),
      customer: form.customer.trim(),
      phone: form.phone.trim(),
      date: form.date,
      items: form.items.map((item) => ({
        ...item,
        name: item.name.trim(),
        quantity: Number(item.quantity),
        price: Number(item.price),
      })),
      subtotal,
      discount,
      tax,
      taxIncluded: !!form.taxIncluded,
      total,
      paid,
      status: statusFor(total, paid),
    };

    if (!(await askConfirm(`Create sale ${newSale.id} for ₹${newSale.total}?`))) return;

    setSales((previous) => [newSale, ...previous]);
    addCustomer(newSale.customer, newSale.phone);
    setSettings((previous) => ({
      ...previous,
      invoice: { ...previous.invoice, nextNumber: String(number + 1) },
    }));
    const firstPayment = { party: newSale.customer, phone: newSale.phone, reference: newSale.id, transactionType: "Sales", date: newSale.date };
    if (split) {
      addPayment({ ...firstPayment, amount: cashNow, method: "Cash" });
      addPayment({ ...firstPayment, amount: round2(paid - cashNow), method: "Online" });
    } else {
      addPayment({ ...firstPayment, amount: paid, method: newMethod });
    }
    setProducts((previous) =>
      previous.map((p) => (sold[p.id] ? { ...p, quantity: p.quantity - sold[p.id] } : p))
    );
    setShowCreate(false);
    setShare(saleMessage(newSale));
    notify("Sale created successfully.");
  };

  /* ---------- record a payment on an existing sale ---------- */

  const recordPayment = async (event) => {
    event.preventDefault();
    if (!selectedSale) return;

    const balanceDue = round2(selectedSale.total - selectedSale.paid);
    const amount = round2(payAmount);

    if (!Number.isFinite(amount) || amount <= 0) {
      notify("Enter a valid payment amount.");
      return;
    }

    if (server.active) {
      try {
        await server.pay(selectedSale, amount, payMethod);
        setPayAmount("");
        notify("Payment recorded.");
      } catch (error) {
        notify(error.message);
      }
      return;
    }

    if (amount > balanceDue) {
      notify(`Payment cannot be more than the balance due (${currency(balanceDue)}).`);
      return;
    }

    const cash = round2(cashPart);
    if (payMethod === "Cash + Online" && !(cash > 0 && cash < amount)) {
      notify("Cash amount must be more than 0 and less than the amount being paid.");
      return;
    }

    if (!(await askConfirm(`Record payment of ₹${amount}?`))) return;

    setSales((previous) =>
      previous.map((sale) => {
        if (sale.id !== selectedSale.id) return sale;

        const newPaid = round2(sale.paid + amount);
        return { ...sale, paid: newPaid, status: statusFor(sale.total, newPaid) };
      })
    );

    const entry = { party: selectedSale.customer, phone: selectedSale.phone, reference: selectedSale.id, transactionType: "Sales" };
    if (payMethod === "Cash + Online") {
      addPayment({ ...entry, amount: cash, method: "Cash" });
      addPayment({ ...entry, amount: round2(amount - cash), method: "Online" });
    } else {
      addPayment({ ...entry, amount, method: payMethod });
    }
    setCashPart("");
    setPayAmount("");
    setShare(paymentMessage({ ...selectedSale, paid: round2(selectedSale.paid + amount) }, amount, payMethod));
    notify("Payment recorded.");
  };

  /* ---------- export + print ---------- */

  const exportCSV = async () => {
    const headers = [
      "Invoice ID",
      "Customer",
      "Phone",
      "Date",
      "Items",
      "Subtotal",
      "Discount",
      "Tax",
      "Total",
      "Paid",
      "Balance",
      "Status",
    ];

    const rows = (server.active ? await server.allMatching() : filteredSales).map((sale) => [
      sale.id,
      sale.customer,
      sale.phone,
      sale.date,
      itemCount(sale),
      sale.subtotal,
      sale.discount,
      sale.tax,
      sale.total,
      sale.paid,
      sale.status === "cancelled" ? 0 : round2(sale.total - sale.paid),
      sale.status,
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
    link.download = "sales.csv";
    link.click();

    URL.revokeObjectURL(url);
    notify("Sales report exported.");
  };

  const printInvoice = (sale) => {
    const printWindow = window.open("", "_blank");

    if (!printWindow) {
      notify("Please allow pop-ups to print the invoice.");
      return;
    }

    const itemRows = sale.items
      .map(
        (item) => `
          <tr>
            <td>${escapeHtml(item.name)}</td>
            <td>${item.quantity}</td>
            <td>${currency(item.price)}</td>
            <td>${currency(item.quantity * item.price)}</td>
          </tr>
        `
      )
      .join("");

    printWindow.document.write(`
      <!DOCTYPE html>
      <html>
        <head>
          <title>${escapeHtml(sale.id)}</title>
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
              width: 320px;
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
            @media print {
              button { display: none; }
            }
          </style>
        </head>
        <body>
          ${billHeader(settings, escapeHtml)}
          <h1>SALES INVOICE</h1>
          <p class="muted">Invoice: ${escapeHtml(sale.id)}</p>

          <div class="details">
            <div>
              <strong>Bill To</strong>
              <p>${escapeHtml(sale.customer)}</p>
              <p>${escapeHtml(sale.phone)}</p>
            </div>
            <div>
              <strong>Invoice Date</strong>
              <p>${formatDate(sale.date)}</p>
            </div>
          </div>

          <table>
            <thead>
              <tr>
                <th>Product</th>
                <th>Quantity</th>
                <th>Price</th>
                <th>Amount</th>
              </tr>
            </thead>
            <tbody>${itemRows}</tbody>
          </table>

          <div class="totals">
            <div><span>Subtotal</span><strong>${currency(sale.subtotal)}</strong></div>
            <div><span>Discount</span><strong>${currency(sale.discount)}</strong></div>
            <div><span>${escapeHtml(settings.tax.taxLabel)}${sale.taxIncluded ? " (included in prices)" : ""}</span><strong>${currency(sale.tax)}</strong></div>
            <div class="grand"><span>Total</span><strong>${currency(sale.total)}</strong></div>
            <div><span>Paid</span><strong>${currency(sale.paid)}</strong></div>
            <div><span>Balance</span><strong>${currency(round2(sale.total - sale.paid))}</strong></div>
          </div>

          <p style="margin-top:45px;text-align:center">
            ${escapeHtml(settings.invoice.footer)}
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

  const closeDetails = () => {
    setSelectedId(null);
    setPayAmount("");
  };

  const selectedBalance = selectedSale
    ? round2(selectedSale.total - selectedSale.paid)
    : 0;

  const canCollect =
    mayCollect && selectedSale && selectedSale.status !== "cancelled" && selectedBalance > 0;

  return (
    <div className={pageStack}>
      <Toast message={toast} />

      {/* HEADER */}

      <PageHeader
        bare
        title="Sales"
        subtitle="Create invoices, track payments and print bills."
      >
        {(
          <>
            <div className="min-w-[220px] flex-1 max-md:w-full max-md:flex-none">
            <SearchBox
                value={search}
                onChange={setSearch}
                placeholder="Search invoice, customer or phone..."
                width={2000}
              />
            </div>
          </>
        )}
        <div className="bill-tools">
        {(
          <>
            <DateFilter compact value={dateFilter} onChange={setDateFilter} />
            <PaymentMethodFilter allLabel="Payment" value={methodFilter} onChange={setMethodFilter} />
          </>
        )}
        <button className={btnSecondary} onClick={exportCSV} aria-label="Export CSV">
          <Download size={16} />
          <span className="btn-label">Export CSV</span>
        </button>

        {mayCreate && (
<button className={btnPrimary} onClick={openCreate}>
          <Plus size={16} />
          <span>Create<span className="btn-label"> Sale</span></span>
        </button>
)}
        </div>
      </PageHeader>

      {maySell && !mayCreate && (
        <p className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs text-amber-800">
          You can view records, but creating a bill needs access to Products. Ask your shop owner.
        </p>
      )}

      {isOwner && (
        <>

      {/* SUMMARY CARDS */}

      <SummaryGrid compact>
        <SummaryCard
          icon={ShoppingCart}
          tone="blue"
          label="Total Sales"
          value={currency(billed)}
          hint={`${activeCount} active invoices`}
        />
        <SummaryCard
          icon={CheckCircle}
          tone="green"
          label="Amount Collected"
          value={currency(collected)}
          hint={`${totals ? totals.paidBills : paidCount} fully paid`}
        />
        <SummaryCard
          icon={AlertCircle}
          tone="red"
          label="Outstanding"
          value={currency(due)}
          hint="Balance still to collect"
        />
        <SummaryCard
          icon={Receipt}
          tone="blue"
          label="Total Invoices"
          value={billCount}
          hint="Including cancelled"
        />
      </SummaryGrid>
        </>
      )}

      {/* SALES TABLE */}

      <section className={panelClass}>
        <PanelHeading
          title="All Sales"
          subtitle="Invoices, payments and balances in one place."
        />

        <div className={toolbarClass}>

          <FilterTabs
            items={[
              { label: "All", value: "all" },
              { label: "Paid", value: "paid" },
              { label: "Partial", value: "partial" },
              { label: "Pending", value: "pending" },
              { label: "Cancelled", value: "cancelled" },
            ]}
            value={filter}
            onChange={setFilter}
          />
        </div>

        <TableWrap
          minWidth={980}
          headings={[
            "Invoice",
            "Customer",
            "Date",
            "Items",
            "Total",
            "Paid",
            "Balance",
            "Status",
            "Actions",
          ]}
        >
          {shown.map((sale) => (
            <tr key={sale.id} className={rowClass}>
              <td className={`${tdClass} font-bold text-blue-600`}>
                {sale.id}
              </td>
              <td className={`${tdClass} font-semibold text-slate-800`}>
                {sale.customer}
              </td>
              <td className={`${tdClass} text-slate-600`}>
                {formatDate(sale.date)}
              </td>
              <td className={`${tdClass} text-slate-600`}>{itemCount(sale)}</td>
              <td className={`${tdClass} font-bold text-slate-800`}>
                {currency(sale.total)}
              </td>
              <td className={`${tdClass} font-semibold text-green-600`}>
                {currency(sale.paid)}
              </td>
              <td className={`${tdClass} font-semibold text-red-600`}>
                {sale.status === "cancelled"
                  ? "—"
                  : currency(round2(sale.total - sale.paid))}
                {mayCollect && sale.status !== "cancelled" && sale.total - sale.paid > 0.005 && (
                    <button
                      type="button"
                      className="ml-2 cursor-pointer rounded-md border-0 bg-blue-600 px-2 py-1 text-[10px] font-semibold text-white"
                      onClick={() => {
                        setSelectedId(sale.id);
                        setPayAmount("");
                      }}
                    >
                      Pay
                    </button>
                )}
              </td>
              <td className={tdClass}>
                <StatusBadge tone={statusTone[sale.status] || "slate"}>
                  <span className="capitalize">{sale.status}</span>
                </StatusBadge>
              </td>
              <td className={tdClass}>
                <div className="flex items-center gap-1.5">
                  <WhatsAppButton phone={sale.phone} {...billMessage(sale)} />
                  <button
                    className="inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-md border-0 bg-blue-50 px-3 text-[11px] font-semibold text-blue-600 transition duration-200 hover:bg-blue-600 hover:text-white"
                    onClick={() => {
                      setSelectedId(sale.id);
                      setPayAmount("");
                    }}
                  >
                    <Eye size={15} />
                    View
                  </button>

                  {isOwner && !server.active && (
<>
<button
                    className={`${iconButtonHover} disabled:cursor-not-allowed disabled:opacity-30`}
                    title={sale.items.every((item) => item.productId) ? "Edit" : "Sample records cannot be edited"}
                    disabled={sale.status === "cancelled" || !sale.items.every((item) => item.productId)}
                    onClick={() => openEdit(sale)}
                  >
                    <EditIcon size={15} />
                  </button>
                  <button className={`${iconButtonHover} disabled:cursor-not-allowed disabled:opacity-30`} title="Delete" onClick={() => deleteSale(sale)}>
                    <DeleteIcon size={15} />
                  </button>
</>
)}
                </div>
              </td>
            </tr>
          ))}
        </TableWrap>

        {shown.length === 0 && (
          <EmptyState
            icon={Receipt}
            title="No sales found"
            text="Try changing your search or filter."
          />
        )}

        <div className={footerClass}>
          Showing {shown.length} of {totals ? totals.matched : sales.length} sales
          {server.active && pages > 1 && (
            <span className="ml-3 inline-flex items-center gap-2">
              <button type="button" disabled={page === 0} onClick={() => setPage(page - 1)} className="disabled:opacity-40">Previous</button>
              <span>Page {page + 1} of {pages}</span>
              <button type="button" disabled={page + 1 >= pages} onClick={() => setPage(page + 1)} className="disabled:opacity-40">Next</button>
            </span>
          )}
        </div>
      </section>

      {/* CREATE SALE MODAL */}

      {showCreate && (
        <Modal
          title={editingId ? "Edit Sale" : "Create Sale"}
          subtitle="Enter customer, product and payment information."
          size="lg"
          closeOnBackdrop={false}
          onClose={() => setShowCreate(false)}
        >
          <form
            className="grid grid-cols-1 gap-4 min-[481px]:grid-cols-2"
            onSubmit={createSale}
          >
            <FormGroup label="Customer Name *">
              <input
                required
                value={form.customer}
                onChange={chooseCustomer}
                list="sale-customers"
                placeholder="Choose or type a customer"
                className={formInput}
              />
            </FormGroup>

            <datalist id="sale-customers">
              {customers.map((c) => (
                <option key={c.id} value={c.name} />
              ))}
            </datalist>

            <FormGroup label="Phone Number *">
              <input
                required
                value={form.phone}
                onChange={setField("phone")}
                placeholder="Enter phone number"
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

            {/* ITEMS */}

            <div className="col-span-full mt-1 flex items-center justify-between">
              <h3 className="text-[13px] font-semibold text-slate-800">
                Items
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
                  className="grid grid-cols-2 items-end gap-3 rounded-lg border border-slate-200 bg-slate-50 p-3 min-[701px]:grid-cols-[2fr_80px_110px_110px_36px]"
                >
                  <div className="col-span-2 min-[701px]:col-span-1">
                    <FormGroup label="Product">
                      <select
                        required
                        value={item.productId}
                        onChange={(event) => chooseProduct(index, event.target.value)}
                        className={formInput}
                      >
                        <option value="">Choose a product</option>
                        {sellable.map((p) => (
                          <option key={p.id} value={p.id} disabled={canSell(p) < 1}>
                            {p.name} ({canSell(p)} available)
                          </option>
                        ))}
                      </select>
                    </FormGroup>
                  </div>

                  <FormGroup label="Qty">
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

                  <FormGroup label="Unit Price">
                    <input
                      required
                      type="number"
                      min="0"
                      step="0.01"
                      value={item.price}
                      onChange={(event) =>
                        updateItem(index, "price", event.target.value)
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
                        Number(item.quantity || 0) * Number(item.price || 0)
                      )}
                    </strong>
                  </div>

                  <button
                    type="button"
                    title="Remove item"
                    className="flex size-9 cursor-pointer items-center justify-center justify-self-end rounded-md border-0 bg-red-50 text-red-600 transition duration-200 hover:bg-red-600 hover:text-white"
                    onClick={() => removeItem(index)}
                  >
                    <Trash2 size={16} />
                  </button>
                </div>
              ))}
            </div>

            {/* CALCULATION */}

            <div className="col-span-full grid grid-cols-1 gap-4 min-[701px]:grid-cols-3">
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
                  disabled={server.active && !isOwner}
                  onChange={setField("taxRate")}
                  className={formInput}
                />
              </FormGroup>

              <FormGroup label="Amount Paid (₹)">
                <input
                  type="number"
                  min="0"
                  value={form.paid}
                  onChange={setField("paid")}
                  disabled={!!editingId || !mayCollect}
                  className={formInput}
                />
              </FormGroup>

              {!editingId && (
                <FormGroup label="Payment Method">
                  <select
                    value={newMethod}
                    onChange={(event) => setNewMethod(event.target.value)}
                    className={formInput}
                  >
                    {["Cash", "Online", "UPI", "Card", "Bank Transfer", "Credit Card", "Debit Card", "Cheque", "Cash + Online", "Other"].map((name) => (
                      <option key={name}>{name}</option>
                    ))}
                  </select>
                </FormGroup>
              )}

              {!editingId && newMethod === "Cash + Online" && !(paid > 0) && (
                <p className="text-[11px] text-amber-600">Enter Amount Paid to split it into cash and online.</p>
              )}

              {!editingId && paid > 0 && newMethod === "Cash + Online" && (
                <FormGroup label="Cash part (₹)">
                  <input
                    required
                    type="number"
                    min="0.01"
                    step="0.01"
                    value={newCash}
                    onChange={(event) => setNewCash(event.target.value)}
                    className={formInput}
                  />
                  <span className="text-[11px] text-slate-500">
                    Online: {currency(Math.max(0, round2(paid - Number(newCash))))}
                  </span>
                </FormGroup>
              )}
            </div>

            <TotalBox
              rows={[
                ["Subtotal", currency(subtotal)],
                ["Discount", `- ${currency(discount)}`],
                ["Tax", currency(tax)],
                ["Grand Total", currency(total), { strong: true }],
                ["Balance Due", currency(balance), { tone: "red" }],
              ]}
            />

            {editing && (
              <div className="col-span-full flex flex-col gap-2.5 border-t border-slate-200 pt-3 min-[481px]:flex-row">
                <button
                  type="button"
                  className={`${btnSecondary} w-full min-[481px]:w-auto`}
                  onClick={async () => { if (await cancelSale(editing)) setShowCreate(false); }}
                >
                  <CancelIcon size={15} />
                  Cancel Sale
                </button>
                <button
                  type="button"
                  className={`${btnSecondary} w-full text-red-600 min-[481px]:w-auto`}
                  onClick={async () => { if (await deleteSale(editing)) setShowCreate(false); }}
                >
                  <DeleteIcon size={15} />
                  Delete
                </button>
              </div>
            )}

            <FormActions
              onCancel={() => setShowCreate(false)}
              submitLabel={editingId ? "Save Changes" : "Create Sale"}
            />
          </form>
        </Modal>
      )}

      {/* SALE DETAILS MODAL */}

      {selectedSale && (
        <Modal
          title="Sale Details"
          subtitle={selectedSale.id}
          size="lg"
          onClose={closeDetails}
        >
          <div className="mb-4 grid grid-cols-1 gap-3 rounded-lg border border-slate-200 bg-slate-50 p-4 min-[481px]:grid-cols-4">
            {[
              ["Customer", selectedSale.customer],
              ["Phone", <span className="inline-flex items-center gap-1.5">{selectedSale.phone}<WhatsAppButton phone={selectedSale.phone} message={`Hello ${selectedSale.customer},`} /></span>],
              ["Invoice Date", formatDate(selectedSale.date)],
              ["Status", <span className="capitalize">{selectedSale.status}</span>],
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
              Items
            </h3>

            <div className="rounded-lg border border-slate-200">
              {selectedSale.items.map((item, index) => (
                <div
                  key={index}
                  className="flex items-center justify-between gap-4 border-b border-slate-100 px-4 py-3 last:border-b-0"
                >
                  <div className="flex flex-col gap-1">
                    <strong className="text-[13px] font-semibold text-slate-800">
                      {item.name}
                    </strong>
                    <span className="text-[11px] text-slate-500">
                      {item.quantity} × {currency(item.price)}
                    </span>
                  </div>

                  <strong className="text-[13px] font-bold text-slate-800">
                    {currency(item.quantity * item.price)}
                  </strong>
                </div>
              ))}
            </div>
          </div>

          {isOwner && <CollectedPayments reference={selectedSale.id} />}
          <div className="grid">
            <TotalBox
              rows={[
                ["Subtotal", currency(selectedSale.subtotal)],
                ["Discount", `- ${currency(selectedSale.discount)}`],
                ["Tax", currency(selectedSale.tax)],
                ["Total", currency(selectedSale.total), { strong: true }],
                ["Paid", currency(selectedSale.paid)],
                [
                  "Balance Due",
                  selectedSale.status === "cancelled"
                    ? "—"
                    : currency(selectedBalance),
                  { tone: "red" },
                ],
              ]}
            />
          </div>

          {isOwner && canCancel && (
            <button
              type="button"
              onClick={() => cancelSale(selectedSale)}
              className="mt-4 cursor-pointer text-xs font-semibold text-red-600"
            >
              Cancel this sale
            </button>
          )}

          {canCollect && (
            <form
              onSubmit={recordPayment}
              className="mt-4 flex flex-col gap-2.5 rounded-lg border border-blue-100 bg-blue-50 p-4 min-[481px]:flex-row min-[481px]:items-end"
            >
              <div className="min-w-0 flex-1">
                <FormGroup label="Record a payment (₹)">
                  <input
                    type="number"
                    min="0.01"
                    step="0.01"
                    max={selectedBalance}
                    value={payAmount}
                    onChange={(event) => setPayAmount(event.target.value)}
                    placeholder={`Up to ${currency(selectedBalance)}`}
                    className={formInput}
                  />
                </FormGroup>
              </div>

              <label className="flex flex-col gap-[7px] text-[11px] font-semibold text-slate-700">
                Method
                <select
                  value={payMethod}
                  onChange={(event) => setPayMethod(event.target.value)}
                  className={formInput}
                >
                  {["Cash", "Online", "UPI", "Card", "Bank Transfer", "Credit Card", "Debit Card", "Cheque", "Cash + Online", "Other"].map((name) => (
                    <option key={name}>{name}</option>
                  ))}
                </select>
              </label>

              {payMethod === "Cash + Online" && (
                <label className="flex flex-col gap-[7px] text-[11px] font-semibold text-slate-700">
                  Cash part (₹)
                  <input
                    required
                    type="number"
                    min="0.01"
                    step="0.01"
                    value={cashPart}
                    onChange={(event) => setCashPart(event.target.value)}
                    className={formInput}
                  />
                  <span className="font-normal text-slate-500">
                    Online: {currency(Math.max(0, round2(Number(payAmount) - Number(cashPart))))}
                  </span>
                </label>
              )}

              <button
                type="submit"
                className={`${btnPrimary} h-10 w-full min-[481px]:w-auto`}
              >
                Record Payment
              </button>
            </form>
          )}

          {server.active && isOwner && selectedSale.status !== "cancelled" && selectedSale.items.some((i) => i.quantity > (i.returnedQty || 0)) && (
            <PartialReturn
              key={selectedSale.serverId}
              rental={selectedSale}
              onSave={async (items) => {
                try {
                  await server.returnSome(selectedSale, items);
                  setSelectedId(null);
                  notify("Returned items saved.");
                } catch (error) {
                  notify(error.message);
                }
              }}
            />
          )}
          <div className="mt-5 flex flex-col-reverse gap-2.5 min-[481px]:flex-row min-[481px]:justify-end">
            <button
              className={`${btnSecondary} w-full min-[481px]:w-auto`}
              onClick={closeDetails}
            >
              Close
            </button>

            <WhatsAppButton phone={selectedSale.phone} label="WhatsApp" {...billMessage(selectedSale)} />
            <button type="button" className="rounded-md border border-green-600 px-3 py-2 text-xs font-semibold text-green-700" onClick={() => shareInvoice(selectedSale, settings).then((message) => message && notify(message)).catch(() => notify("Could not make the PDF."))}>
              Send PDF on WhatsApp
            </button>
            <button type="button" className="rounded-md border border-slate-200 px-3 py-2 text-xs font-semibold" onClick={() => downloadInvoice(selectedSale, settings).catch(() => notify("Could not make the PDF."))}>
                Download PDF
              </button>
            <button
              className={`${btnPrimary} w-full min-[481px]:w-auto`}
              onClick={() => printInvoice(selectedSale)}
            >
              <Printer size={16} />
              Print Invoice
            </button>
          </div>
        </Modal>
      )}
      <SharePrompt data={share} onClose={() => setShare(null)} />
    </div>
  );
}