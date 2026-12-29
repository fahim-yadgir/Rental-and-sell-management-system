// Shared shop logic used by more than one page
import { getStored, useStored } from "./store";
import { useAuth } from "../context/AuthContext";
import { useServerAlerts } from "./serverAlerts";
import { getBranches, activeBranch } from "./branches";
import { initialProducts, initialSales, initialRentals, initialPayments, initialPurchases, initialCustomers, initialSuppliers, initialExpenses, initialStaff, defaultSettings } from "./sampleData";

// Most units of a product that are out on rent on any one day between two
// dates (YYYY-MM-DD). An overdue rental counts as out until it is returned.
export function rentedUnits(rentals, productId, from, to, today) {
  const bookings = rentals
    .filter((r) => !r.returned)
    .map((r) => ({
      start: r.startDate,
      end: r.returnDate < today ? today : r.returnDate,
      units: r.items
        .filter((item) => item.productId === productId)
        .reduce((sum, item) => sum + Number(item.quantity) - (item.returnedQty || 0), 0),
    }))
    .filter((b) => b.units > 0 && b.start <= to && b.end >= from);

  // The busiest day is always the first day or the day some booking starts
  const days = [from, ...bookings.map((b) => b.start).filter((d) => d > from)];

  return Math.max(
    0,
    ...days.map((day) =>
      bookings.filter((b) => b.start <= day && b.end >= day).reduce((sum, b) => sum + b.units, 0)
    )
  );
}

// Adds a record to the Payments page when money is received or paid elsewhere.
export function useAddPayment() {
  const [, setPayments] = useStored("payments", initialPayments);

  const { user } = useAuth();

  return ({ party, phone, reference, transactionType, amount, date, type = "Customer Payment", method = "Cash", notes = "" }) => {
    if (!(amount > 0)) return;

    // Money a staff member collects from a customer is tracked until the owner has it
    let collection = {};
    if (user?.role === "staff" && type === "Customer Payment") {
      const customers = getStored("customers", initialCustomers);
      const customer =
        customers.find((c) => phone && c.phone === phone) ?? customers.find((c) => c.name === party);
      collection = {
        customerId: customer?.id ?? null,
        collectedBy: user.staffId,
        collectedByName: user.name,
        collectedAt: new Date().toISOString(),
        verificationStatus: method === "Cash" ? "Pending Handover" : "Verified",
      };
    }
    setPayments((previous) => [
      {
        id: `PAY-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        party,
        type,
        reference,
        transactionType,
        amount,
        date: date ?? new Date().toLocaleDateString("en-CA"),
        method,
        status: "Completed",
        notes,
        ...collection,
      },
      ...previous,
    ]);
  };
}

// Customer activity history shared by Sales and Rentals.
export function useAddCustomerActivity() {
  const [, setActivities] = useStored("customerActivities", []);
  return ({ customer, phone = "", reference, transactionType, action, description, actor = "Owner", date }) => {
    const entry = {
      id: `ACT-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      customer: String(customer || "Unknown customer"),
      phone,
      reference,
      transactionType,
      action,
      description,
      actor,
      date: date || new Date().toLocaleDateString("en-CA"),
      createdAt: new Date().toISOString(),
    };
    setActivities((previous) => [entry, ...previous]);
  };
}

// Business details shown at the top of printed bills
// Business details for a bill. The current branch's address and phone replace the business ones
export function billBusiness({ business: shop, branch: serverBranch }) {
  const branch = serverBranch ?? getBranches().find((b) => b.id === activeBranch()) ?? {};
  return {
    ...shop,
    ...(branch.address && { address: branch.address, city: "", state: "", pincode: "" }),
    ...(branch.phone && { phone: branch.phone }),
  };
}

export function billHeader(settings, escape) {
  const { invoice } = settings;
  const business = billBusiness(settings);
  const address = [business.address, business.city, business.state, business.pincode]
    .filter(Boolean)
    .join(", ");

  const lines = [
    address,
    [business.phone, business.email].filter(Boolean).join(" | "),
    invoice.showGst && business.gstin ? `GSTIN: ${business.gstin}` : "",
  ].filter(Boolean);

  return `<div style="border-bottom:2px solid #26292e;margin-bottom:20px">
    ${invoice.showLogo && business.logo?.startsWith("data:image/") ? `<img src="${escape(business.logo)}" alt="" style="max-height:60px">` : ""}
    <h2 style="margin:0 0 6px">${escape(business.name)}</h2>
    ${lines.map((line) => `<p style="margin:0 0 6px">${escape(line)}</p>`).join("")}
  </div>`;
}

const NONE = {};
const rupees = (n) => `₹${Math.round(n).toLocaleString("en-IN")}`;

// Alerts are worked out from current records. Only "read" and "dismissed" are
// saved. An id changes when the situation changes, so the alert comes back.
export function useAlerts() {
  const { user } = useAuth();
  // Signed-in users get alerts from the server; read and dismissed marks stay in this browser
  const onServer = !!user?.server && (user.role === "owner" || user.role === "staff");
  const remote = useServerAlerts(onServer && (user.role === "owner" || !!user.permissions?.notifications?.view));
  const [products] = useStored("products", initialProducts, "rent-sell-products-v1");
  const [sales] = useStored("sales", initialSales);
  const [rentals] = useStored("rentals", initialRentals);
  const [state, setState] = useStored("alert-state", NONE);
  const [settings] = useStored("settings", defaultSettings);

  const today = new Date().toLocaleDateString("en-CA");
  const all = [];
  const add = (id, title, message, category, priority, reference, date = today) =>
    all.push({ id, title, message, category, priority, reference, date, time: "Today", read: state[id] === "read" });

  for (const r of rentals) {
    if (r.returned) continue;
    const days = Math.round((new Date(r.returnDate) - new Date(today)) / 86400000);
    if (days < 0) {
      add(`overdue-${r.id}`, "Overdue Rental", `${r.customer} was due to return ${r.id} on ${r.returnDate}.`, "Rental", "High", r.id);
    } else if (days <= 2 && r.startDate <= today) {
      add(`due-${r.id}-${r.returnDate}`, "Rental Return Due Soon", `${r.customer}'s rental ${r.id} is due on ${r.returnDate}.`, "Rental", "Medium", r.id);
    }
  }

  for (const p of products) {
    if (p.quantity <= p.minStock) {
      add(`stock-${p.id}-${p.quantity}`, "Low Stock Alert", `${p.name} has ${p.quantity} left (minimum ${p.minStock}).`, "Inventory", p.quantity === 0 ? "High" : "Medium", p.code);
    }
  }

  // Products in stock that expire within 30 days
  for (const p of products) {
    if (!p.expiryDate || p.quantity <= 0) continue;
    const days = Math.round((new Date(p.expiryDate) - new Date(today)) / 86400000);
    if (days > 30) continue;
    const text = days < 0 ? "expired on" : "expires on";
    add(`expiry-${p.id}-${p.expiryDate}`, days < 0 ? "Product Expired" : "Product Expiring Soon", `${p.name} ${text} ${p.expiryDate}.`, "Inventory", days <= 7 ? "High" : "Medium", p.code);
  }

  for (const x of [...sales.filter((s) => s.status !== "cancelled"), ...rentals.filter((r) => !r.cancelled)]) {
    const balance = x.total - x.paid;
    if (balance > 0.005) {
      add(`pay-${x.id}-${Math.round(balance)}`, "Payment Pending", `${x.customer} owes ${rupees(balance)} on ${x.id}.`, "Payment", "Low", x.id);
    }
  }

  // Settings > Notifications decides which kinds are shown
  const switches = { stock: "lowStock", due: "upcomingRental", overdue: "overdueRental", pay: "pendingPayment", expiry: "expiry" };
  const source = onServer
    ? remote.map((a) => ({ ...a, time: "Today", read: state[a.id] === "read" }))
    : all;
  const alerts = source.filter(
    (a) => state[a.id] !== "dismissed" && settings.notifications?.[switches[a.id.split("-")[0]]] !== false
  );

  // Accepts the same updater the page used with useState
  const setAlerts = (update) => {
    const next = update(alerts);
    setState((previous) => {
      const result = { ...previous };
      for (const alert of alerts) {
        const kept = next.find((a) => a.id === alert.id);
        if (!kept) result[alert.id] = "dismissed";
        else if (kept.read) result[alert.id] = "read";
      }
      return result;
    });
  };

  return [alerts, setAlerts];
}

// ---------- Customer and supplier balances ----------

// The figures saved on a contact are its opening figures. Records made in the
// app are added on top, so paying a bill lowers the balance by itself.
const sampleIds = new Set(
  [...initialSales, ...initialRentals, ...initialPurchases].map((r) => r.id)
);
const clean = (text) => String(text ?? "").trim().toLowerCase();
const belongsTo = (contact, name, phone) =>
  clean(contact.name) === clean(name) || (!!phone && clean(contact.phone) === clean(phone));
const total = (list, value) => list.reduce((sum, item) => sum + Number(value(item) || 0), 0);

// Money paid on a sample bill since the start. The bill itself is already
// counted in the opening figures, so only the new payment is applied.
const originalPaid = new Map(
  [...initialSales, ...initialRentals, ...initialPurchases].map((r) => [r.id, r.paid])
);
const paidSince = (list) => total(list, (r) => r.paid - originalPaid.get(r.id));

export function useCustomerTotals(customers) {
  const [sales] = useStored("sales", initialSales);
  const [rentals] = useStored("rentals", initialRentals);
  const all = [...sales.filter((s) => s.status !== "cancelled"), ...rentals.filter((r) => !r.cancelled)];
  const records = all.filter((r) => !sampleIds.has(r.id));
  const samples = all.filter((r) => sampleIds.has(r.id));

  return customers.map((c) => {
    const own = records.filter((r) => belongsTo(c, r.customer, r.phone));
    return {
      ...c,
      totalOrders: c.totalOrders + own.length,
      totalSpent:
        c.totalSpent +
        total(own, (r) => r.total - (r.deposit || 0)) +
        total(samples.filter((r) => belongsTo(c, r.customer, r.phone)), (r) => r.lateFee),
      outstanding: Math.max(
        0,
        c.outstanding +
          total(samples.filter((r) => belongsTo(c, r.customer, r.phone)), (r) => r.lateFee) +
          total(own, (r) => Math.max(0, r.total - r.paid)) -
          paidSince(samples.filter((r) => belongsTo(c, r.customer, r.phone)))
      ),
    };
  });
}

export function useSupplierTotals(suppliers) {
  const [purchases] = useStored("purchases", initialPurchases);
  const records = purchases.filter((p) => !sampleIds.has(p.id));

  return suppliers.map((s) => {
    const own = records.filter((p) => belongsTo(s, p.supplier, p.phone));
    const oldPaid = paidSince(
      purchases.filter((p) => sampleIds.has(p.id) && belongsTo(s, p.supplier, p.phone))
    );
    return {
      ...s,
      totalPurchases: s.totalPurchases + own.length,
      totalAmount: s.totalAmount + total(own, (p) => p.total),
      paidAmount: s.paidAmount + total(own, (p) => p.paid) + oldPaid,
      outstanding: Math.max(0, s.outstanding + total(own, (p) => Math.max(0, p.total - p.paid)) - oldPaid),
    };
  });
}

// Saves a new customer or supplier typed into a bill
export function useAddContact(kind) {
  const isCustomer = kind === "customers";
  const [, setContacts] = useStored(kind, isCustomer ? initialCustomers : initialSuppliers);

  return (name, phone) => {
    setContacts((previous) => {
      if (previous.some((c) => belongsTo(c, name, phone))) return previous;
      const figures = isCustomer
        ? { totalOrders: 0, totalSpent: 0, outstanding: 0 }
        : { contactPerson: "", totalPurchases: 0, totalAmount: 0, paidAmount: 0, outstanding: 0 };
      return [
        {
          id: `${isCustomer ? "CUS" : "SUP"}-${Date.now()}`,
          name: name.trim(),
          phone: phone ?? "",
          email: "",
          address: "",
          joined: new Date().toLocaleDateString("en-CA"),
          ...figures,
        },
        ...previous,
      ];
    });
  };
}

// ---------- Clearing the demo records ----------

// Removes only the sample records. Records added in the app are kept.
export function useClearSampleData() {
  const lists = [
    [useStored("products", initialProducts, "rent-sell-products-v1"), initialProducts],
    [useStored("customers", initialCustomers), initialCustomers],
    [useStored("suppliers", initialSuppliers), initialSuppliers],
    [useStored("sales", initialSales), initialSales],
    [useStored("rentals", initialRentals), initialRentals],
    [useStored("purchases", initialPurchases), initialPurchases],
    [useStored("expenses", initialExpenses), initialExpenses],
    [useStored("payments", initialPayments), initialPayments],
    [useStored("staff", initialStaff), initialStaff],
  ];

  return () => {
    for (const [[, setRecords], samples] of lists) {
      const ids = new Set(samples.map((sample) => sample.id));
      setRecords((previous) => previous.filter((record) => !ids.has(record.id)));
    }
  };
}