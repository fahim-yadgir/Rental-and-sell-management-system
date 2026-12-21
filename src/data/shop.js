// Shared shop logic used by more than one page
import { useStored } from "./store";
import { initialProducts, initialSales, initialRentals, initialPayments } from "./sampleData";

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
        .reduce((sum, item) => sum + Number(item.quantity), 0),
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

  return ({ party, reference, transactionType, amount, date, type = "Customer Payment", notes = "" }) => {
    if (!(amount > 0)) return;
    setPayments((previous) => [
      {
        id: `PAY-${Date.now()}`,
        party,
        type,
        reference,
        transactionType,
        amount,
        date: date ?? new Date().toLocaleDateString("en-CA"),
        method: "Cash",
        status: "Completed",
        notes,
      },
      ...previous,
    ]);
  };
}

// Business details shown at the top of printed bills
export function billHeader({ business, invoice }, escape) {
  const address = [business.address, business.city, business.state, business.pincode]
    .filter(Boolean)
    .join(", ");

  const lines = [
    address,
    [business.phone, business.email].filter(Boolean).join(" | "),
    invoice.showGst && business.gstin ? `GSTIN: ${business.gstin}` : "",
  ].filter(Boolean);

  return `<div style="border-bottom:2px solid #26292e;margin-bottom:20px">
    <h2 style="margin:0 0 6px">${escape(business.name)}</h2>
    ${lines.map((line) => `<p style="margin:0 0 6px">${escape(line)}</p>`).join("")}
  </div>`;
}

const NONE = {};
const rupees = (n) => `₹${Math.round(n).toLocaleString("en-IN")}`;

// Alerts are worked out from current records. Only "read" and "dismissed" are
// saved. An id changes when the situation changes, so the alert comes back.
export function useAlerts() {
  const [products] = useStored("products", initialProducts, "rent-sell-products-v1");
  const [sales] = useStored("sales", initialSales);
  const [rentals] = useStored("rentals", initialRentals);
  const [state, setState] = useStored("alert-state", NONE);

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

  for (const x of [...sales.filter((s) => s.status !== "cancelled"), ...rentals]) {
    const balance = x.total - x.paid;
    if (balance > 0.005) {
      add(`pay-${x.id}-${Math.round(balance)}`, "Payment Pending", `${x.customer} owes ${rupees(balance)} on ${x.id}.`, "Payment", "Low", x.id);
    }
  }

  const alerts = all.filter((a) => state[a.id] !== "dismissed");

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