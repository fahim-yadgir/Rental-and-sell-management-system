// Alerts worked out from live records, limited to what the user may see
const DAY = 86_400_000;
const istDate = (time) => new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata" }).format(time);
const rupees = (paise) => `₹${(paise / 100).toLocaleString("en-IN")}`;

export function alertService({ alerts, plans, shopId, can }) {
  return {
    async list() {
      const { features } = await plans.entitlements(shopId);
      if (!features.includes("alerts")) return { enabled: false, items: [] };

      const now = Date.now();
      const today = istDate(now);
      const items = [];
      const add = (id, title, message, category, priority, reference) =>
        items.push({ id, title, message, category, priority, reference, date: today });

      if (can("rentals")) {
        for (const r of await alerts.dueRentals(istDate(now + 2 * DAY))) {
          const who = r.customer ?? "Customer";
          if (r.dueDate < today) add(`overdue-${r.number}`, "Overdue Rental", `${who} was due to return ${r.number} on ${r.dueDate}.`, "Rental", "High", r.number);
          else if (r.startDate <= today) add(`due-${r.number}-${r.dueDate}`, "Rental Return Due Soon", `${who}'s rental ${r.number} is due on ${r.dueDate}.`, "Rental", "Medium", r.number);
        }
      }
      if (can("products")) {
        for (const p of await alerts.lowStock()) {
          add(`stock-${p.id}-${p.branchId}-${p.onHand}`, "Low Stock Alert", `${p.name} has ${p.onHand} left (minimum ${p.minStock}).`, "Inventory", p.onHand === 0 ? "High" : "Medium", p.code);
        }
        for (const p of await alerts.expiring(istDate(now + 30 * DAY))) {
          const gone = p.expiryDate < today;
          add(`expiry-${p.id}-${p.branchId}-${p.expiryDate}`, gone ? "Product Expired" : "Product Expiring Soon", `${p.name} ${gone ? "expired" : "expires"} on ${p.expiryDate}.`, "Inventory", p.expiryDate <= istDate(now + 7 * DAY) ? "High" : "Medium", p.code);
        }
      }
      const bills = [...(can("sales") ? await alerts.unpaidSales() : []), ...(can("rentals") ? await alerts.unpaidRentals() : [])];
      for (const b of bills) {
        const balance = b.total - b.paid;
        add(`pay-${b.number}-${balance}`, "Payment Pending", `${b.customer ?? "Walk-in"} owes ${rupees(balance)} on ${b.number}.`, "Payment", "Low", b.number);
      }
      return { enabled: true, items };
    },
  };
}