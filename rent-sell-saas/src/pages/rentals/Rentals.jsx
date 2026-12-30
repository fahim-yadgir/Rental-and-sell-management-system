import MessageTemplates from "../../components/ui/MessageTemplates";
import { downloadRentalInvoice, shareRentalInvoice } from "../../data/invoicePdf";
import { useServerRentals, PAGE_SIZE } from "../../data/serverRentals";
import { currency, round2, escapeHtml, localISO } from "../../utils/format";
import { useAuth } from "../../context/AuthContext";
import { useCan } from "../../data/useCan";
import { useShopSettings } from "../../data/serverShop";
import PartialReturn from "../../components/ui/PartialReturn";
import CollectedPayments from "../../components/ui/CollectedPayments";
import { askConfirm } from "../../components/ui/Confirm";
import SharePrompt from "../../components/ui/SharePrompt";
import { rentalMessage, paymentMessage } from "../../data/messages";
import { useEffect, useMemo, useState } from "react";
import DateFilter, { emptyDateFilter, inDateRange } from "../../components/ui/DateFilter";
import PaymentMethodFilter from "../../components/ui/PaymentMethodFilter";
import WhatsAppButton from "../../components/ui/WhatsAppButton";
import {
  Plus,
  Download,
  Eye,
  Printer,
  Trash2,
  RotateCcw,
  Receipt,
  CalendarDays,
  AlertTriangle,
  AlertCircle,
  IndianRupee,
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
import { defaultSettings, initialRentals, initialProducts, initialCustomers, initialPayments } from "../../data/sampleData";
import { billHeader, useAddPayment, rentedUnits, useAddContact } from "../../data/shop";

/* ---------- sample data ----------
   One record per rental. The booking status (Upcoming / Active / Overdue /
   Returned) is worked out from the dates and the `returned` flag, and the
   payment status (Paid / Partial / Pending) from `total` and `paid`. */

/* ---------- helpers ---------- */

const daysBetween = (from, to) =>
  Math.round(
    (new Date(`${to}T00:00:00`) - new Date(`${from}T00:00:00`)) / 86400000
  );

const plural = (count) => `${count} day${count === 1 ? "" : "s"}`;

const formatDate = (date) =>
  date ? new Date(`${date}T00:00:00`).toLocaleDateString("en-IN") : "—";

const paymentFor = (total, paid) =>
  paid >= total ? "paid" : paid > 0 ? "partial" : "pending";

const itemSummary = (rental) =>
  rental.items.length === 1
    ? rental.items[0].name
    : `${rental.items[0].name} +${rental.items.length - 1} more`;

// Booking state, worked out from the dates.
function getBooking(rental, today) {
  if (rental.cancelled) {
    return { key: "cancelled", label: "Cancelled", tone: "slate", hint: "", hintClass: "text-slate-400" };
  }

  if (rental.returned) {
    return {
      key: "returned",
      label: "Returned",
      tone: "slate",
      hint: rental.returnedOn ? `on ${formatDate(rental.returnedOn)}` : "",
      hintClass: "text-slate-400",
    };
  }

  if (today < rental.startDate) {
    const days = daysBetween(today, rental.startDate);
    return {
      key: "upcoming",
      label: "Upcoming",
      tone: "blue",
      hint: `Starts in ${plural(days)}`,
      hintClass: "text-blue-600",
    };
  }

  if (today > rental.returnDate) {
    const days = daysBetween(rental.returnDate, today);
    return {
      key: "overdue",
      label: "Overdue",
      tone: "red",
      hint: `${plural(days)} late`,
      hintClass: "text-red-600",
    };
  }

  const left = daysBetween(today, rental.returnDate);
  return {
    key: "active",
    label: "Active",
    tone: "green",
    hint: left === 0 ? "Due today" : `Due in ${plural(left)}`,
    hintClass: left === 0 ? "text-amber-600" : "text-green-600",
  };
}

const paymentTone = { paid: "green", partial: "amber", pending: "red" };

const emptyItem = { productId: "", name: "", quantity: 1, rate: 0 };

const DURATION_OPTIONS = [
  { value: "1w", label: "1 week", days: 7 },
  { value: "1m", label: "1 month", months: 1 },
  { value: "3m", label: "3 months", months: 3 },
  { value: "6m", label: "6 months", months: 6 },
  { value: "12m", label: "1 year", months: 12 },
  { value: "custom", label: "Custom (choose return date)" },
];

// Return date for a fixed duration. 31 Jan + 1 month gives the end of February.
const endDate = (start, period) => {
  const option = DURATION_OPTIONS.find((o) => o.value === period);
  const [year, month, day] = start.split("-").map(Number);
  if (option.days) return new Date(year, month - 1, day + option.days).toLocaleDateString("en-CA");
  const lastDay = new Date(year, month - 1 + option.months + 1, 0).getDate();
  return new Date(year, month - 1 + option.months, Math.min(day, lastDay)).toLocaleDateString("en-CA");
};

const emptyForm = () => ({
  period: "custom",
  customer: "",
  phone: "",
  date: localISO(),
  startDate: localISO(),
  returnDate: "",
  items: [{ ...emptyItem }],
  discount: 0,
  taxRate: 18,
  deposit: 0,
  paid: 0,
});

// The chosen dates as start and end times, for the server
const timeRange = ({ range, from, to }) => {
  const at = (date, time) => new Date(`${date}T${time}`).getTime();
  const day = (daysAgo = 0) => new Date(Date.now() - daysAgo * 86_400_000).toLocaleDateString("en-CA");
  const [start, end] = {
    today: [day(), day()], week: [day(6), day()], month: [`${day().slice(0, 7)}-01`, day()], custom: [from, to],
  }[range] ?? [];
  return { from: start ? at(start, "00:00:00") : undefined, to: end ? at(end, "23:59:59.999") : undefined };
};

export default function Rentals() {
  // One page for owner and staff: staff are limited by their permissions
  const isOwner = useAuth().user?.role !== "staff";
  const can = useCan();
  const maySell = can("rentals", "create");
  const mayCollect = can("rentals", "collectPayment");
  const addCustomer = useAddContact("customers");
  const addPayment = useAddPayment();
  const [localRentals, setRentals] = useStored("rentals", initialRentals);
  // Signed-in owners use the backend; other sessions keep browser storage
  const [search, setSearch] = useState("");
  const [dateFilter, setDateFilter] = useState(emptyDateFilter);
  const [filter, setFilter] = useState("all");
  const [paymentFilter, setPaymentFilter] = useState("all");
  const [dueWithin, setDueWithin] = useState("all");
  const [customDays, setCustomDays] = useState("7");
  const [page, setPage] = useState(0);
  const days = dueWithin === "custom" ? customDays : dueWithin;
  const server = useServerRentals((message) => notify(message), { view: {
    search, booking: filter, payment: paymentFilter, page, ...timeRange(dateFilter),
    dueBy: filter === "active" && days !== "all" && days !== "" ? new Date(Date.now() + Number(days) * 86_400_000).toLocaleDateString("en-CA") : undefined,
  } });
  // A bill needs a product list, so creating one also needs product access
  const mayCreate = maySell && server.mayViewProducts !== false;
  const rentals = server.active ? server.rentals : localRentals;
  const [today] = useState(() => localISO());

  const [localProducts] = useStored("products", initialProducts, "rent-sell-products-v1");
  const products = server.active ? server.products : localProducts;
  const [localCustomers] = useStored("customers", initialCustomers);
  const customers = server.active ? server.customers : localCustomers;
  const [editingId, setEditingId] = useState(null);
  const [localPayments, setPayments] = useStored("payments", initialPayments);
  const payments = server.active ? server.payments : localPayments;
  const editing = rentals.find((r) => r.id === editingId) || null;
  const rentable = products.filter((p) => p.type !== "Sell");
  const [savedSettings] = useStored("settings", defaultSettings);
  const settings = useShopSettings(savedSettings);
  const [methodFilter, setMethodFilter] = useState("all");
  // Narrows the Active list to rentals due within a number of days

  const [showCreate, setShowCreate] = useState(false);
  const [selectedId, setSelectedId] = useState(null);
  const [returnId, setReturnId] = useState(null);
  const [refundDeposit, setRefundDeposit] = useState(true);
  const [keepAmount, setKeepAmount] = useState(null); // null = all that is unused
  const [extendDate, setExtendDate] = useState("");
  const [payAmount, setPayAmount] = useState("");
  const [payMethod, setPayMethod] = useState("Cash");
  const [cashPart, setCashPart] = useState("");
  // Payment choice on the create form
  const [newMethod, setNewMethod] = useState("Cash");
  const [newCash, setNewCash] = useState("");

  const [form, setForm] = useState(emptyForm);
  const [toast, setToast] = useState("");
  const [share, setShare] = useState(null);

  const notify = (message) => {
    setToast(message);
    setTimeout(() => setToast(""), 2500);
  };

  // Every rental plus its derived booking / payment state.
  const list = useMemo(
    () =>
      rentals.map((rental) => ({
        ...rental,
        booking: getBooking(rental, today),
        payment: paymentFor(rental.total, rental.paid),
        balance: rental.cancelled ? 0 : round2(rental.total - rental.paid),
      })),
    [rentals, today]
  );

  const selected = list.find((rental) => rental.id === selectedId) || null;
  const returning = list.find((rental) => rental.id === returnId) || null;

  /* ---------- create-form totals ---------- */

  const duration = Math.max(
    1,
    form.returnDate ? daysBetween(form.startDate, form.returnDate) : 1
  );

  const subtotal = round2(
    form.items.reduce(
      (sum, item) =>
        sum +
        Number(item.quantity || 0) * Number(item.rate || 0) * duration,
      0
    )
  );

  const discount = Math.min(subtotal, Math.max(0, Number(form.discount || 0)));
  const taxableAmount = Math.max(0, subtotal - discount);
  const rate = Number(form.taxRate || 0);
  const tax = round2((taxableAmount * rate) / (form.taxIncluded ? 100 + rate : 100));
  const deposit = Math.max(0, Number(form.deposit || 0));
  const total = round2(taxableAmount + (form.taxIncluded ? 0 : tax) + deposit);
  const paid = Math.min(total, Math.max(0, Number(form.paid || 0)));
  const balance = Math.max(0, round2(total - paid));

  /* ---------- list + summary ---------- */

  const filteredRentals = useMemo(() => {
    const query = search.toLowerCase();

    return list.filter((rental) => {
      const matchesSearch =
        rental.id.toLowerCase().includes(query) ||
        rental.customer.toLowerCase().includes(query) ||
        rental.phone.includes(query) ||
        rental.items.some((item) => item.name.toLowerCase().includes(query));

      const matchesFilter = filter === "all" || rental.booking.key === filter;

      const matchesPayment =
        paymentFilter === "all" || rental.payment === paymentFilter;

      const limit = dueWithin === "custom" ? customDays : dueWithin;
      const matchesDue =
        filter !== "active" ||
        limit === "all" ||
        limit === "" ||
        daysBetween(today, rental.returnDate) <= Number(limit);

      return matchesSearch && matchesFilter && matchesPayment && matchesDue && inDateRange(rental.date, dateFilter);
    });
  }, [list, search, filter, paymentFilter, dueWithin, customDays, today, dateFilter]);

  const datedList = list.filter((rental) => inDateRange(rental.date, dateFilter));

  // The tabs count every booking in the chosen dates, not only this page
  const countOf = (key) => server.active && server.summary
    ? server.summary[key === "all" ? "bills" : key]
    : key === "all"
      ? datedList.length
      : datedList.filter((rental) => rental.booking.key === key).length;

  const activeCount = countOf("active");
  const overdueCount = countOf("overdue");
  const rentalRevenue = round2(
    methodFilter === "all"
      ? datedList.reduce((sum, rental) => sum + (rental.cancelled ? 0 : rental.total - rental.deposit), 0)
      : payments.filter((payment) => datedList.some((rental) => rental.id === payment.reference) && payment.type === "Customer Payment" && payment.status === "Completed" && payment.method === methodFilter)
          .reduce((sum, payment) => sum + Number(payment.amount || 0), 0)
  );
  const outstanding = round2(
    datedList.reduce((sum, rental) => sum + rental.balance, 0)
  );

  // With the backend, the list is already filtered and the totals come from SQL
  const totals = server.active ? server.summary : null;
  const shown = server.active ? list : filteredRentals;
  const methodKey = { Cash: "cash", Online: "online", UPI: "upi", Card: "card", "Bank Transfer": "bank" }[methodFilter] ?? methodFilter;
  const revenue = totals ? (methodFilter === "all" ? totals.revenuePaise : totals.methods[methodKey] ?? 0) / 100 : rentalRevenue;
  const owed = totals ? totals.duePaise / 100 : outstanding;
  const pageCount = Math.max(1, Math.ceil((totals?.matched ?? 0) / PAGE_SIZE));
  useEffect(() => setPage(0), [search, filter, paymentFilter, dueWithin, customDays, dateFilter]);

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

  // Units not booked by anyone else for the chosen dates
  const freeUnits = (product) => {
    const to = form.returnDate > form.startDate ? form.returnDate : form.startDate;
    return Math.max(0, product.quantity - rentedUnits((server.active ? server.open ?? [] : rentals).filter((r) => r.id !== editingId && (!server.active || r.branchId === server.branchId)), product.id, form.startDate, to, today));
  };

  const chooseProduct = (index, productId) => {
    const product = products.find((p) => p.id === productId);
    setForm((previous) => ({
      ...previous,
      items: previous.items.map((item, i) =>
        i === index
          ? { ...item, productId, name: product?.name ?? "", rate: product?.rentalPrice ?? 0 }
          : item
      ),
    }));
  };

  const chooseCustomer = (event) => {
    const name = event.target.value;
    const match = customers.find((c) => c.name === name);
    setForm((previous) => ({ ...previous, customer: name, phone: match?.phone ?? previous.phone }));
  };

  const removeItem = (index) => {
    if (form.items.length === 1) {
      notify("At least one rental item is required.");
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
    setForm({ ...emptyForm(), period: { Weekly: "1w", Monthly: "1m" }[settings.rental.defaultUnit] ?? "custom",
      returnDate: { Weekly: endDate(localISO(), "1w"), Monthly: endDate(localISO(), "1m") }[settings.rental.defaultUnit] ?? "", taxRate: enabled ? Number(gstRate) || 0 : 0, taxIncluded: !!pricesIncludeTax });
    setEditingId(null);
    setShowCreate(true);
  };

  const openEdit = (rental) => {
    const net = rental.subtotal - rental.discount;
    setForm({
      ...emptyForm(),
      customer: rental.customer,
      phone: rental.phone,
      date: rental.date,
      startDate: rental.startDate,
      returnDate: rental.returnDate,
      items: rental.items.map((item) => ({ ...item })),
      discount: rental.discount,
      taxIncluded: !!rental.taxIncluded,
      taxRate: net > 0 ? Math.round((rental.tax / (rental.taxIncluded ? net - rental.tax : net)) * 10000) / 100 : 0,
      deposit: rental.deposit,
      paid: rental.paid,
    });
    setEditingId(rental.id);
    setShowCreate(true);
  };

  // Money paid on a cancelled rental is recorded as refunded
  const cancelRental = async (rental) => {
    const refund = rental.paid > 0 ? ` A refund of ₹${rental.paid} will be recorded.` : "";
    if (!await askConfirm(`Cancel ${rental.id}?${refund}`)) return;
    if (server.active) {
      try {
        await server.cancel(rental);
        notify("Rental cancelled.");
        return true;
      } catch (error) {
        notify(error.message);
        return;
      }
    }
    setRentals((previous) =>
      previous.map((r) =>
        r.id === rental.id ? { ...r, cancelled: true, returned: true, returnedOn: today } : r
      )
    );
    addPayment({
      party: rental.customer,
      reference: rental.id,
      transactionType: "Rental",
      type: "Refund",
      amount: rental.paid,
      notes: "Rental cancelled",
    });
    return true;
  };

  const deleteRental = async (rental) => {
    if (!await askConfirm(`Delete ${rental.id}? Its payment entries are removed too. This cannot be undone.`)) return;
    if (server.active) {
      try {
        await server.remove(rental);
        setSelectedId(null);
        notify("Rental deleted.");
        return true;
      } catch (error) {
        notify(error.message);
        return;
      }
    }
    setPayments((previous) => previous.filter((x) => x.reference !== rental.id));
    setRentals((previous) => previous.filter((r) => r.id !== rental.id));
    setSelectedId(null);
    return true;
  };

  const createRental = async (event) => {
    event.preventDefault();
    if (!mayCreate || (!mayCollect && Number(form.paid) > 0)) {
      notify("You do not have permission for this.");
      return;
    }

    if (!form.customer.trim() || !form.phone.trim()) {
      notify("Customer name and phone are required.");
      return;
    }

    if (!form.returnDate || form.returnDate < form.startDate) {
      notify("Please select a valid return date.");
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

    if (settings.rental.depositRequired && !(Number(form.deposit) > 0)) {
      notify("Enter a security deposit, or switch this off in Settings > Rental.");
      return;
    }

    const wanted = {};
    form.items.forEach((item) => {
      wanted[item.productId] = (wanted[item.productId] || 0) + Number(item.quantity);
    });

    for (const [id, quantity] of Object.entries(wanted)) {
      const product = products.find((p) => p.id === id);
      if (!product) {
        notify("Choose a product for each item.");
        return;
      }
      if (quantity > freeUnits(product)) {
        notify(`Only ${freeUnits(product)} of ${product.name} free for these dates.`);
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
        startDate: form.startDate,
        returnDate: form.returnDate,
        duration,
        items: form.items.map((item) => ({
          ...item,
          quantity: Number(item.quantity),
          rate: Number(item.rate),
          returnedQty: item.returnedQty,
        })),
        subtotal,
        discount,
        tax,
        taxIncluded: !!form.taxIncluded,
        deposit,
        total,
      };
      if (!(await askConfirm(`Save changes to ${updated.id}?`))) return;
      if (server.active) {
        try {
          await server.update(rentals.find((r) => r.id === updated.id), { ...form, deposit });
          setShowCreate(false);
          setEditingId(null);
          notify("Rental updated.");
        } catch (error) {
          notify(error.message);
        }
        return;
      }

      setRentals((previous) => previous.map((r) => (r.id === updated.id ? updated : r)));
      setPayments((previous) =>
        previous.map((x) => (x.reference === updated.id ? { ...x, party: updated.customer } : x))
      );
      addCustomer(updated.customer, updated.phone);
      setShowCreate(false);
      setEditingId(null);
      setShare(rentalMessage(updated, "Updated rental"));
      notify("Rental updated.");
      return;
    }

    const split = newMethod === "Cash + Online" && paid > 0;
    const cashNow = round2(newCash);
    if (split && !(cashNow > 0 && cashNow < paid)) {
      notify("Cash amount must be more than 0 and less than the amount paid.");
      return;
    }

    if (server.active) {
      if (!form.returnDate) return notify("Choose a return date.");
      if (!/^[6-9]\d{9}$/.test(form.phone.replace(/\D/g, "").slice(-10))) return notify("Enter a 10-digit mobile number.");
      if (!(await askConfirm(`Create this rental for ₹${total}?`))) return;
      try {
        const number = await server.create({ ...form, customer: form.customer.trim(), deposit, paid, method: newMethod, cashPart: cashNow });
        setShowCreate(false);
        notify(`Rental ${number} created.`);
      } catch (error) {
        notify(error.message);
      }
      return;
    }

    const rental = {
      id: `RNT-${Date.now()}`,
      customer: form.customer.trim(),
      phone: form.phone.trim(),
      date: form.date,
      startDate: form.startDate,
      returnDate: form.returnDate,
      duration,
      items: form.items.map((item) => ({
        productId: item.productId,
        name: item.name.trim(),
        quantity: Number(item.quantity),
        rate: Number(item.rate),
        returnedQty: item.returnedQty,
      })),
      subtotal,
      discount,
      tax,
      taxIncluded: !!form.taxIncluded,
      deposit,
      total,
      paid,
      returned: false,
    };

    if (!(await askConfirm(`Create rental for ${rental.customer}, total ₹${rental.total}?`))) return;

    setRentals((previous) => [rental, ...previous]);
    addCustomer(rental.customer, rental.phone);
    const firstPayment = { party: rental.customer, phone: rental.phone, reference: rental.id, transactionType: "Rental", date: rental.date };
    if (split) {
      addPayment({ ...firstPayment, amount: cashNow, method: "Cash" });
      addPayment({ ...firstPayment, amount: round2(paid - cashNow), method: "Online" });
    } else {
      addPayment({ ...firstPayment, amount: paid, method: newMethod });
    }
    setShowCreate(false);
    setShare(rentalMessage(rental));
    notify("Rental created successfully.");
  };

  /* ---------- payments and returns ---------- */

  const recordPayment = async (event) => {
    event.preventDefault();
    if (!selected) return;

    const amount = round2(payAmount);

    if (!Number.isFinite(amount) || amount <= 0) {
      notify("Enter a valid payment amount.");
      return;
    }

    if (amount > selected.balance) {
      notify(`Payment cannot be more than the balance due (${currency(selected.balance)}).`);
      return;
    }

    const cash = round2(cashPart);
    if (payMethod === "Cash + Online" && !(cash > 0 && cash < amount)) {
      notify("Cash amount must be more than 0 and less than the amount being paid.");
      return;
    }

    if (!(await askConfirm(`Record payment of ₹${amount}?`))) return;
    if (server.active) {
      try {
        const split = payMethod === "Cash + Online";
        if (split) await server.pay(selected, Number(cashPart), "Cash");
        await server.pay(selected, split ? amount - Number(cashPart) : amount, split ? "Online" : payMethod);
        setPayAmount("");
        notify("Payment recorded.");
      } catch (error) {
        notify(error.message);
      }
      return;
    }

    setRentals((previous) =>
      previous.map((rental) =>
        rental.id === selected.id
          ? { ...rental, paid: round2(rental.paid + amount) }
          : rental
      )
    );

    const entry = { party: selected.customer, phone: selected.phone, reference: selected.id, transactionType: "Rental" };
    if (payMethod === "Cash + Online") {
      addPayment({ ...entry, amount: cash, method: "Cash" });
      addPayment({ ...entry, amount: round2(amount - cash), method: "Online" });
    } else {
      addPayment({ ...entry, amount, method: payMethod });
    }
    setCashPart("");
    setPayAmount("");
    setShare(paymentMessage({ ...selected, paid: round2(selected.paid + amount) }, amount, payMethod));
    notify("Payment recorded.");
  };

  // Late fee typed by hand; null means use the amount worked out from Settings
  const [feeOverride, setFeeOverride] = useState(null);

  const daysLate = returning
    ? Math.max(0, Math.round((new Date(today) - new Date(returning.returnDate)) / 86400000))
    : 0;
  const chargedDays = Math.max(0, daysLate - (Number(settings.rental.gracePeriod) || 0));
  const suggestedFee = chargedDays * (Number(settings.rental.lateFee) || 0);
  const lateFee = Math.max(0, Number(feeOverride ?? suggestedFee) || 0);

  // What is left of the deposit after the bill and late fee
  const unusedDeposit = returning ? Math.max(0, round2((returning.depositHeld || 0) - (returning.billDue || 0) - lateFee)) : 0;
  const keep = refundDeposit ? 0 : Math.min(unusedDeposit, Math.max(0, Number(keepAmount ?? unusedDeposit) || 0));

  const openReturn = (rental) => {
    setKeepAmount(null);
    setFeeOverride(null);
    setReturnId(rental.id);
    setRefundDeposit(true);
  };

  const confirmReturn = async () => {
    if (!returning) return;
    if (server.active) {
      try {
        await server.returnAll(returning, { lateFee, gracePeriod: settings.rental.gracePeriod, lateFeeRate: settings.rental.lateFee, keep });
        setReturnId(null);
        notify("Rental marked as returned.");
      } catch (error) {
        notify(error.message);
      }
      return;
    }

    setRentals((previous) =>
      previous.map((rental) =>
        rental.id === returning.id
          ? {
              ...rental,
              returned: true,
              returnedOn: today,
              lateFee,
              total: round2(rental.total + lateFee),
              depositRefunded: rental.deposit > 0 ? refundDeposit : false,
            }
          : rental
      )
    );

    if (refundDeposit) {
      addPayment({
        party: returning.customer,
        reference: returning.id,
        transactionType: "Rental",
        type: "Refund",
        amount: Math.min(returning.deposit, returning.paid),
        notes: "Security deposit refund",
      });
    }
    setReturnId(null);
    setShare(rentalMessage({ ...returning, lateFee, total: round2(returning.total + lateFee), depositRefunded: returning.deposit > 0 && refundDeposit }, "Rental returned"));
    notify("Rental marked as returned.");
  };

  /* ---------- export + print ---------- */

  const exportCSV = async () => {
    const headers = [
      "Rental ID",
      "Customer",
      "Phone",
      "Invoice Date",
      "Start Date",
      "Return Date",
      "Days",
      "Items",
      "Subtotal",
      "Discount",
      "Tax",
      "Security Deposit",
      "Total",
      "Paid",
      "Balance",
      "Rental Status",
      "Payment Status",
    ];

    const rows = (server.active ? (await server.allMatching()).map((r) => ({ ...r, booking: getBooking(r, today), payment: paymentFor(r.total, r.paid), balance: r.cancelled ? 0 : round2(r.total - r.paid) })) : filteredRentals).map((rental) => [
      rental.id,
      rental.customer,
      rental.phone,
      rental.date,
      rental.startDate,
      rental.returnDate,
      rental.duration,
      rental.items.map((item) => `${item.name} x${item.quantity}`).join("; "),
      rental.subtotal,
      rental.discount,
      rental.tax,
      rental.deposit,
      rental.total,
      rental.paid,
      rental.balance,
      rental.booking.label,
      rental.payment,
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
    link.download = "rentals.csv";
    link.click();

    URL.revokeObjectURL(url);
    notify("Rental report exported.");
  };

  const printInvoice = (rental) => {
    const printWindow = window.open("", "_blank");

    if (!printWindow) {
      notify("Please allow pop-ups to print the invoice.");
      return;
    }

    const itemRows = rental.items
      .map(
        (item) => `
          <tr>
            <td>${escapeHtml(item.name)}</td>
            <td>${item.quantity}</td>
            <td>${currency(item.rate)}</td>
            <td>${currency(item.quantity * item.rate * rental.duration)}</td>
          </tr>
        `
      )
      .join("");

    printWindow.document.write(`
      <!DOCTYPE html>
      <html>
        <head>
          <title>${escapeHtml(rental.id)}</title>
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
          <h1>RENTAL INVOICE</h1>
          <p class="muted">Rental: ${escapeHtml(rental.id)}</p>

          <div class="details">
            <div>
              <strong>Customer</strong>
              <p>${escapeHtml(rental.customer)}</p>
              <p>${escapeHtml(rental.phone)}</p>
            </div>

            <div>
              <strong>Invoice Date</strong>
              <p>${formatDate(rental.date)}</p>
              <strong>Rental Period</strong>
              <p>${formatDate(rental.startDate)} to ${formatDate(rental.returnDate)}</p>
              <p>Duration: ${plural(rental.duration)}</p>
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
            <div><span>Subtotal</span><strong>${currency(rental.subtotal)}</strong></div>
            <div><span>Discount</span><strong>${currency(rental.discount)}</strong></div>
            <div><span>${escapeHtml(settings.tax.taxLabel)}${rental.taxIncluded ? " (included in prices)" : ""}</span><strong>${currency(rental.tax)}</strong></div>
            <div><span>Security Deposit</span><strong>${currency(rental.deposit)}</strong></div>
            ${rental.lateFee ? `<div><span>Late Fee</span><strong>${currency(rental.lateFee)}</strong></div>` : ""}
            <div class="grand"><span>Total</span><strong>${currency(rental.total)}</strong></div>
            <div><span>Paid</span><strong>${currency(rental.paid)}</strong></div>
            <div><span>Balance</span><strong>${currency(round2(rental.total - rental.paid))}</strong></div>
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

  // A fixed duration fills in the return date; Custom leaves it to the user
  const setDates = (changes) =>
    setForm((current) => {
      const next = { ...current, ...changes };
      if (next.period !== "custom" && next.startDate) {
        next.returnDate = endDate(next.startDate, next.period);
      }
      return next;
    });

  const closeDetails = () => {
    setSelectedId(null);
    setPayAmount("");
  };

  return (
    <div className={pageStack}>
      <Toast message={toast} />

      {/* HEADER */}

      <PageHeader
        title="Rentals"
        subtitle="Manage bookings, returns, invoices and rental payments."
      >
        <button className={btnSecondary} onClick={exportCSV}>
          <Download size={16} />
          Export CSV
        </button>

        {mayCreate && (
<button className={btnPrimary} onClick={openCreate}>
          <Plus size={16} />
          Create Rental
        </button>
)}
      </PageHeader>

      {maySell && !mayCreate && (
        <p className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs text-amber-800">
          You can view records, but creating a bill needs access to Products. Ask your shop owner.
        </p>
      )}

      {server.active && server.hasMore && (
        <button type="button" className={`${btnSecondary} self-start`} onClick={server.loadMore}>
          Load more rentals
        </button>
      )}

      {isOwner && (
        <>
      <div className="flex flex-wrap items-center gap-3">
        <DateFilter value={dateFilter} onChange={setDateFilter} />
        <PaymentMethodFilter value={methodFilter} onChange={setMethodFilter} />
      </div>

      {/* SUMMARY */}

      <SummaryGrid>
        <SummaryCard
          icon={CalendarDays}
          tone="green"
          label="Active Rentals"
          value={totals ? totals.active : activeCount}
          hint="Currently rented out"
        />
        <SummaryCard
          icon={AlertTriangle}
          tone="red"
          label="Overdue Returns"
          value={totals ? totals.overdue : overdueCount}
          hint="Past their return date"
        />
        <SummaryCard
          icon={IndianRupee}
          tone="blue"
          label="Rental Revenue"
          value={currency(revenue)}
          hint="Billed, excluding deposits"
        />
        <SummaryCard
          icon={AlertCircle}
          tone="red"
          label="Outstanding"
          value={currency(owed)}
          hint="Balance still to collect"
        />
      </SummaryGrid>
        </>
      )}

      {/* RENTAL LIST */}

      <section className={panelClass}>
        <PanelHeading
          title="All Rentals"
          subtitle="Bookings, returns and payments in one place."
        />

        <div className={toolbarClass}>
          <SearchBox
            value={search}
            onChange={setSearch}
            placeholder="Search rental, customer, phone or item..."
            width={300}
          />

          <FilterTabs
            items={[
              { label: `All (${countOf("all")})`, value: "all" },
              { label: `Upcoming (${countOf("upcoming")})`, value: "upcoming" },
              { label: `Active (${countOf("active")})`, value: "active" },
              { label: `Overdue (${countOf("overdue")})`, value: "overdue" },
              { label: `Returned (${countOf("returned")})`, value: "returned" },
            ]}
            value={filter}
            onChange={setFilter}
          />

          {filter === "active" && (
            <>
              <select
                value={dueWithin}
                onChange={(event) => setDueWithin(event.target.value)}
                className={`${formInput} min-[701px]:w-44`}
                aria-label="Days remaining"
              >
                <option value="all">Any days remaining</option>
                <option value="1">Within 1 day</option>
                <option value="3">Within 3 days</option>
                <option value="7">Within 7 days</option>
                <option value="custom">Custom</option>
              </select>
              {dueWithin === "custom" && (
                <input
                  type="number"
                  min="0"
                  value={customDays}
                  onChange={(event) => setCustomDays(event.target.value)}
                  className={`${formInput} min-[701px]:w-24`}
                  aria-label="Custom number of days"
                  placeholder="Days"
                />
              )}
            </>
          )}

          <select
            value={paymentFilter}
            onChange={(event) => setPaymentFilter(event.target.value)}
            className={`${formInput} min-[701px]:w-40`}
            aria-label="Payment status"
          >
            <option value="all">All payments</option>
            <option value="paid">Paid</option>
            <option value="partial">Partial</option>
            <option value="pending">Pending</option>
          </select>
        </div>

        <TableWrap
          minWidth={1100}
          headings={[
            "Rental",
            "Customer",
            "Rental Period",
            "Items",
            "Total",
            "Balance",
            "Status",
            "Payment",
            "Actions",
          ]}
        >
          {shown.map((rental) => (
            <tr key={rental.id} className={rowClass}>
              <td className={`${tdClass} font-bold text-blue-600`}>
                {rental.id}
              </td>

              <td className={`${tdClass} font-semibold text-slate-800`}>
                {rental.customer}
              </td>

              <td className={tdClass}>
                <div className="flex flex-col gap-[3px] text-slate-600">
                  <span>{formatDate(rental.startDate)}</span>
                  <span className="text-[11px] text-slate-400">
                    to {formatDate(rental.returnDate)} · {plural(rental.duration)}
                  </span>
                </div>
              </td>

              <td className={`${tdClass} text-slate-600`}>
                {itemSummary(rental)}
              </td>

              <td className={`${tdClass} font-bold text-slate-800`}>
                {currency(rental.total)}
              </td>

              <td className={`${tdClass} font-semibold text-red-600`}>
                {currency(rental.balance)}
                {mayCollect && rental.balance > 0.005 && (
                    <button
                      type="button"
                      className="ml-2 cursor-pointer rounded-md border-0 bg-blue-600 px-2 py-1 text-[10px] font-semibold text-white"
                      onClick={() => {
                        setSelectedId(rental.id);
                        setPayAmount("");
                      }}
                    >
                      Pay
                    </button>
                )}
              </td>

              <td className={tdClass}>
                <StatusBadge tone={rental.booking.tone}>
                  {rental.booking.label}
                </StatusBadge>
                {rental.booking.hint && (
                  <p
                    className={`mt-1 text-[11px] font-medium ${rental.booking.hintClass}`}
                  >
                    {rental.booking.hint}
                  </p>
                )}
              </td>

              <td className={tdClass}>
                <StatusBadge tone={paymentTone[rental.payment]}>
                  <span className="capitalize">{rental.payment}</span>
                </StatusBadge>
              </td>

              <td className={tdClass}>
                <div className="flex items-center gap-1.5">
                  <button
                    className="inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-md border-0 bg-blue-50 px-3 text-[11px] font-semibold text-blue-600 transition duration-200 hover:bg-blue-600 hover:text-white"
                    onClick={() => {
                      setSelectedId(rental.id);
                      setPayAmount("");
                    }}
                  >
                    <Eye size={15} />
                    View
                  </button>

                  {isOwner && (
<>
<button
                    className={`${iconButtonHover} disabled:cursor-not-allowed disabled:opacity-30`}
                    title={rental.items.every((item) => item.productId) ? "Edit" : "Sample records cannot be edited"}
                    disabled={rental.returned || !rental.items.every((item) => item.productId)}
                    onClick={() => openEdit(rental)}
                  >
                    <EditIcon size={15} />
                  </button>
                  <button className={`${iconButtonHover} disabled:cursor-not-allowed disabled:opacity-30`} title="Delete" onClick={() => deleteRental(rental)}>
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
            title="No rentals found"
            text="Try changing your search or filters."
          />
        )}

        <div className={footerClass}>
          Showing {shown.length} of {totals ? totals.matched : list.length} rentals
          {server.active && pageCount > 1 && (
            <span className="ml-3 inline-flex items-center gap-2">
              <button type="button" disabled={page === 0} onClick={() => setPage(page - 1)} className="disabled:opacity-40">Previous</button>
              <span>Page {page + 1} of {pageCount}</span>
              <button type="button" disabled={page + 1 >= pageCount} onClick={() => setPage(page + 1)} className="disabled:opacity-40">Next</button>
            </span>
          )}
        </div>
      </section>

      {/* CREATE RENTAL MODAL */}

      {showCreate && (
        <Modal
          title={editingId ? "Edit Rental" : "Create Rental"}
          subtitle="Enter booking, product and payment details."
          size="lg"
          closeOnBackdrop={false}
          onClose={() => setShowCreate(false)}
        >
          <form
            className="grid grid-cols-1 gap-4 min-[481px]:grid-cols-2"
            onSubmit={createRental}
          >
            <FormGroup label="Customer Name *">
              <input
                required
                value={form.customer}
                onChange={chooseCustomer}
                list="rental-customers"
                placeholder="Choose or type a customer"
                className={formInput}
              />
            </FormGroup>

            <datalist id="rental-customers">
              {customers.map((c) => (
                <option key={c.id} value={c.name} />
              ))}
            </datalist>

            <FormGroup label="Phone Number *">
              <input
                required
                value={form.phone}
                onChange={setField("phone")}
                placeholder="Customer phone"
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

            <FormGroup label="Rental Duration *">
              <select
                value={form.period}
                onChange={(event) => setDates({ period: event.target.value })}
                className={formInput}
              >
                {DURATION_OPTIONS.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </select>
            </FormGroup>

            <FormGroup label="Rental Start Date *">
              <input
                required
                type="date"
                value={form.startDate}
                onChange={(event) => setDates({ startDate: event.target.value })}
                className={formInput}
              />
            </FormGroup>

            <FormGroup label="Expected Return Date *">
              <input
                required
                type="date"
                min={form.startDate}
                value={form.returnDate}
                onChange={(event) => setDates({ returnDate: event.target.value, period: "custom" })}
                className={formInput}
              />
            </FormGroup>

            <div className="flex flex-col gap-[7px]">
              <span className="text-[11px] font-semibold text-slate-700">
                Total Days
              </span>
              <strong className="flex h-10 items-center text-[13px] font-bold text-slate-800">
                {plural(duration)}
              </strong>
            </div>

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
                  className="grid grid-cols-2 items-end gap-3 rounded-lg border border-slate-200 bg-slate-50 p-3 min-[701px]:grid-cols-[2fr_80px_110px_110px_36px]"
                >
                  <div className="col-span-2 min-[701px]:col-span-1">
                    <FormGroup label="Product / Equipment">
                      <select
                        required
                        value={item.productId}
                        onChange={(event) => chooseProduct(index, event.target.value)}
                        className={formInput}
                      >
                        <option value="">Choose a product</option>
                        {rentable.map((p) => (
                          <option key={p.id} value={p.id} disabled={freeUnits(p) < 1}>
                            {p.name} ({freeUnits(p)} free)
                          </option>
                        ))}
                      </select>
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
                          duration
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

            <div className="col-span-full grid grid-cols-1 gap-4 min-[701px]:grid-cols-2">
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
                ["Rental Subtotal", currency(subtotal)],
                ["Discount", `- ${currency(discount)}`],
                ["Tax", currency(tax)],
                ["Security Deposit", currency(deposit)],
                ["Grand Total", currency(total), { strong: true }],
                ["Balance Due", currency(balance), { tone: "red" }],
              ]}
            />

            {editing && (
              <div className="col-span-full flex flex-col gap-2.5 border-t border-slate-200 pt-3 min-[481px]:flex-row">
                <button
                  type="button"
                  className={`${btnSecondary} w-full min-[481px]:w-auto`}
                  onClick={() => {
                    setShowCreate(false);
                    openReturn(editing);
                  }}
                >
                  <RotateCcw size={15} />
                  Record Return
                </button>
                <button
                  type="button"
                  className={`${btnSecondary} w-full min-[481px]:w-auto`}
                  onClick={async () => { if (await cancelRental(editing)) setShowCreate(false); }}
                >
                  <CancelIcon size={15} />
                  Cancel Rental
                </button>
                <button
                  type="button"
                  className={`${btnSecondary} w-full text-red-600 min-[481px]:w-auto`}
                  onClick={async () => { if (await deleteRental(editing)) setShowCreate(false); }}
                >
                  <DeleteIcon size={15} />
                  Delete
                </button>
              </div>
            )}

            <FormActions
              onCancel={() => setShowCreate(false)}
              submitLabel={editingId ? "Save Changes" : "Create Rental"}
            />
          </form>
        </Modal>
      )}

      {/* RENTAL DETAILS MODAL */}

      {selected && (
        <Modal
          title="Rental Details"
          subtitle={selected.id}
          size="lg"
          onClose={closeDetails}
        >
          <div className="mb-4 grid grid-cols-1 gap-3 rounded-lg border border-slate-200 bg-slate-50 p-4 min-[481px]:grid-cols-3">
            {[
              ["Customer", selected.customer],
              ["Phone", <span className="inline-flex items-center gap-1.5">{selected.phone}<WhatsAppButton phone={selected.phone} message={`Hello ${selected.customer},`} /></span>],
              ["Invoice Date", formatDate(selected.date)],
              ["Rental Start", formatDate(selected.startDate)],
              ["Expected Return", formatDate(selected.returnDate)],
              ["Duration", plural(selected.duration)],
            ].map(([label, value]) => (
              <div key={label} className="flex flex-col gap-1.5">
                <span className="text-[11px] text-slate-500">{label}</span>
                <strong className="text-[13px] font-semibold text-slate-800">
                  {value}
                </strong>
              </div>
            ))}

            <div className="flex flex-col gap-1.5">
              <span className="text-[11px] text-slate-500">Rental Status</span>
              <div>
                <StatusBadge tone={selected.booking.tone}>
                  {selected.booking.label}
                </StatusBadge>
                {selected.booking.hint && (
                  <span
                    className={`ml-2 text-[11px] font-medium ${selected.booking.hintClass}`}
                  >
                    {selected.booking.hint}
                  </span>
                )}
              </div>
            </div>

            <div className="flex flex-col gap-1.5">
              <span className="text-[11px] text-slate-500">Payment</span>
              <div>
                <StatusBadge tone={paymentTone[selected.payment]}>
                  <span className="capitalize">{selected.payment}</span>
                </StatusBadge>
              </div>
            </div>

            <div className="flex flex-col gap-1.5">
              <span className="text-[11px] text-slate-500">Security Deposit</span>
              <strong className="text-[13px] font-semibold text-slate-800">
                {selected.deposit > 0
                  ? `${currency(selected.deposit)} · ${
                      selected.depositRefunded ? "Refunded" : "Held"
                    }`
                  : "None"}
              </strong>
            </div>
          </div>

          <div className="mb-4">
            <h3 className="mb-2 text-[13px] font-semibold text-slate-800">
              Rental Items
            </h3>

            <div className="rounded-lg border border-slate-200">
              {selected.items.map((item, index) => (
                <div
                  key={index}
                  className="flex items-center justify-between gap-4 border-b border-slate-100 px-4 py-3 last:border-b-0"
                >
                  <div className="flex flex-col gap-1">
                    <strong className="text-[13px] font-semibold text-slate-800">
                      {item.name}
                    </strong>
                    <span className="text-[11px] text-slate-500">
                      {item.quantity} × {currency(item.rate)} / day ×{" "}
                      {plural(selected.duration)}
                    </span>
                  </div>

                  <strong className="text-[13px] font-bold text-slate-800">
                    {currency(item.quantity * item.rate * selected.duration)}
                  </strong>
                </div>
              ))}
            </div>
          </div>

          {isOwner && <CollectedPayments reference={selected.id} />}
          <div className="grid">
            <TotalBox
              rows={[
                ["Subtotal", currency(selected.subtotal)],
                ["Discount", `- ${currency(selected.discount)}`],
                ["Tax", currency(selected.tax)],
                ["Security Deposit", currency(selected.deposit)],
                ...(selected.lateFee > 0 ? [["Late Fee", currency(selected.lateFee)]] : []),
                ["Total", currency(selected.total), { strong: true }],
                ["Paid", currency(selected.paid)],
                ["Balance Due", currency(selected.balance), { tone: "red" }],
              ]}
            />
          </div>

          {mayCollect && selected.balance > 0 && (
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
                    max={selected.balance}
                    value={payAmount}
                    onChange={(event) => setPayAmount(event.target.value)}
                    placeholder={`Up to ${currency(selected.balance)}`}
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

          <div className="mt-5 flex flex-col-reverse gap-2.5 min-[481px]:flex-row min-[481px]:justify-end">
            <button
              className={`${btnSecondary} w-full min-[481px]:w-auto`}
              onClick={closeDetails}
            >
              Close
            </button>

            {!selected.cancelled && (
              <WhatsAppButton
                phone={selected.phone}
                option="invoiceSharing"
                label="Send Bill"
                message={`Hello ${selected.customer},\nRental bill ${selected.id} dated ${selected.date}\nItems: ${selected.items.map((item) => `${item.name} x ${item.quantity}`).join(", ")}\nTotal: ₹${selected.total}\nPaid: ₹${selected.paid}\nBalance: ₹${Math.max(0, Math.round((selected.total - selected.paid) * 100) / 100)}`}
              />
            )}

            {!selected.cancelled && !selected.returned && (
              <WhatsAppButton
                phone={selected.phone}
                option="rentalReminder"
                label="Return Reminder"
                message={`Hello ${selected.customer},\nThis is a reminder that rental ${selected.id} is due for return on ${selected.returnDate}.\nItems: ${selected.items.map((item) => `${item.name} x ${item.quantity}`).join(", ")}`}
              />
            )}

            <MessageTemplates phoneInput="wa-rental" bill={{ name: selected.customer, number: selected.id, date: selected.returnDate, total: selected.total, due: Math.max(0, selected.total - selected.paid), shop: settings.business.name }} />
            <input key={selected.id} id="wa-rental" type="tel" inputMode="numeric" defaultValue={selected.phone} placeholder="WhatsApp number" aria-label="WhatsApp number" className="w-36 rounded-md border border-slate-300 px-3 py-2 text-xs" />
            <button type="button" className="rounded-md border border-green-600 px-3 py-2 text-xs font-semibold text-green-700" onClick={() => shareRentalInvoice(selected, settings, document.getElementById("wa-rental").value).then((message) => message && notify(message)).catch(() => notify("Could not make the PDF."))}>
              Send PDF on WhatsApp
            </button>
            <button type="button" className="rounded-md border border-slate-200 px-3 py-2 text-xs font-semibold" onClick={() => downloadRentalInvoice(selected, settings).catch(() => notify("Could not make the PDF."))}>
              Download PDF
            </button>
            <button
              className={`${btnSecondary} w-full min-[481px]:w-auto`}
              onClick={() => printInvoice(selected)}
            >
              <Printer size={16} />
              Print Invoice
            </button>

            {server.active && !selected.returned && (
              <div className="flex flex-wrap items-center gap-2">
                <input type="date" aria-label="New return date" min={selected.returnDate} value={extendDate}
                  onChange={(event) => setExtendDate(event.target.value)} className={`${formInput} w-40`} />
                <button type="button" className={btnSecondary} disabled={!extendDate || extendDate <= selected.returnDate}
                  onClick={async () => {
                    try {
                      await server.extend(selected, extendDate);
                      setExtendDate("");
                      notify("Rental extended.");
                    } catch (error) {
                      notify(error.message);
                    }
                  }}>
                  Extend
                </button>
              </div>
            )}
            {can("rentals", "returnRental") && !selected.returned && (
              <button
                className={`${btnPrimary} w-full min-[481px]:w-auto`}
                onClick={() => {
                  openReturn(selected);
                  closeDetails();
                }}
              >
                <RotateCcw size={16} />
                Record Return
              </button>
            )}
          </div>
        </Modal>
      )}

      {/* RETURN CONFIRMATION */}

      {returning && (
        <Modal size="sm" closeOnBackdrop={false} className="text-center">
          <div className="mx-auto mb-[15px] flex size-[55px] items-center justify-center rounded-full bg-blue-50 text-blue-600">
            <RotateCcw size={25} />
          </div>

          <h3 className="text-[19px] font-bold text-slate-800">
            Confirm Rental Return
          </h3>

          <p className="mt-3 text-[13px] leading-[1.7] text-slate-500">
            Mark <strong>{itemSummary(returning)}</strong> rented by{" "}
            <strong>{returning.customer}</strong> as returned?
          </p>

          {returning.booking.key === "overdue" && (
            <p className="mt-2 text-xs font-medium text-red-600">
              This rental is {returning.booking.hint}.
            </p>
          )}

          {daysLate > 0 && (
            <label className="mt-4 flex flex-col gap-1.5 text-left text-xs text-slate-600">
              Late fee (₹): {daysLate} days late, {chargedDays} charged after the grace period
              <input
                type="number"
                min="0"
                value={feeOverride ?? suggestedFee}
                onChange={(event) => setFeeOverride(event.target.value)}
                className={formInput}
              />
            </label>
          )}

          {returning.deposit > 0 && (
            <>
            <label className="mt-4 flex cursor-pointer items-center justify-center gap-2 text-xs text-slate-600">
              <input
                type="checkbox"
                checked={refundDeposit}
                onChange={(event) => setRefundDeposit(event.target.checked)}
                className="size-4 accent-blue-600"
              />
              Security deposit of {currency(returning.deposit)} refunded
            </label>
              {server.active && !refundDeposit && (
                <label className="mt-2 block text-xs text-slate-600">
                  Amount to keep (unused deposit ₹{unusedDeposit}; the rest is refunded)
                  <input type="number" min="0" max={unusedDeposit} value={keepAmount ?? unusedDeposit}
                    onChange={(event) => setKeepAmount(event.target.value)} className={`${formInput} mt-1`} />
                </label>
              )}
            </>
          )}

          {settings.rental.allowPartialReturn && (
            <PartialReturn
              key={returning.id}
              rental={returning}
              onSave={async (items) => {
                if (server.active) {
                  try {
                    await server.returnSome(returning, items);
                    setReturnId(null);
                    notify("Returned items saved.");
                  } catch (error) {
                    notify(error.message);
                  }
                  return;
                }
                setRentals((previous) => previous.map((r) => (r.id === returning.id ? { ...r, items } : r)));
                notify("Returned items saved.");
              }}
            />
          )}
          <div className="mt-[22px] flex flex-col-reverse justify-center gap-2.5 min-[481px]:flex-row">
            <button
              className={`${btnSecondary} w-full min-[481px]:w-auto`}
              onClick={() => setReturnId(null)}
            >
              Cancel
            </button>

            <button
              className={`${btnPrimary} w-full min-[481px]:w-auto`}
              onClick={confirmReturn}
            >
              Confirm Return
            </button>
          </div>
        </Modal>
      )}
      <SharePrompt data={share} onClose={() => setShare(null)} />
    </div>
  );
}