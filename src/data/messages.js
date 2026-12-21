// WhatsApp text for each activity. Each function returns { phone, message }.
const money = (n) => `₹${(Math.round(Number(n || 0) * 100) / 100).toLocaleString("en-IN")}`;
const share = (phone, lines) => ({ phone, message: lines.filter(Boolean).join("\n") });
const itemLines = (items, key, suffix) =>
  items.map((i) => `- ${i.name} x ${i.quantity} @ ${money(i[key])}${suffix}`);

export const saleMessage = (s, title = "Your invoice") =>
  share(s.phone, [
    `Hello ${s.customer},`, `${title}: ${s.id}`, `Date: ${s.date}`, "", "Items:", ...itemLines(s.items, "price", ""), "",
    `Subtotal: ${money(s.subtotal)}`, `Discount: ${money(s.discount)}`, `Tax: ${money(s.tax)}`,
    `Total: ${money(s.total)}`, `Paid: ${money(s.paid)}`, `Balance: ${money(Math.max(0, s.total - s.paid))}`,
  ]);

export const rentalMessage = (r, title = "Your rental") =>
  share(r.phone, [
    `Hello ${r.customer},`, `${title}: ${r.id}`, `Booking date: ${r.date}`, `From: ${r.startDate}`, `Return by: ${r.returnDate}`, "",
    "Items:", ...itemLines(r.items, "rate", " (rate)"), "",
    `Discount: ${money(r.discount)}`, `Tax: ${money(r.tax)}`, `Deposit: ${money(r.deposit)}`,
    r.lateFee > 0 && `Late fee: ${money(r.lateFee)}`,
    r.depositRefunded && "Deposit refunded: Yes",
    `Total: ${money(r.total)}`, `Paid: ${money(r.paid)}`, `Balance: ${money(Math.max(0, r.total - r.paid))}`,
  ]);

export const paymentMessage = (record, amount, method) =>
  share(record.phone, [
    `Hello ${record.customer},`, `We received your payment of ${money(amount)} (${method}) for ${record.id}.`,
    `Total: ${money(record.total)}`, `Paid: ${money(record.paid)}`, `Balance: ${money(Math.max(0, record.total - record.paid))}`,
  ]);

export const purchaseMessage = (p, title = "Purchase") =>
  share(p.phone, [
    `Hello ${p.supplier},`, `${title}: ${p.id}`, `Date: ${p.date}`, "", "Items:", ...itemLines(p.lines || [], "cost", ""), "",
    `Total: ${money(p.total)}`, `Paid: ${money(p.paid)}`, `Balance: ${money(Math.max(0, p.total - p.paid))}`,
  ]);

export const supplierPaymentMessage = (supplier, amount, method) =>
  share(supplier.phone, [
    `Hello ${supplier.name},`, `We have paid you ${money(amount)} (${method}).`,
    `Remaining balance: ${money(Math.max(0, supplier.outstanding - amount))}`,
  ]);

export const contactMessage = (c, kind) =>
  share(c.phone, [
    `Hello ${c.name},`, `Your ${kind} details are saved with us:`, `Name: ${c.name}`, `Phone: ${c.phone}`,
    c.email && `Email: ${c.email}`, c.address && `Address: ${c.address}`,
  ]);

export const receiptMessage = (p, phone) =>
  share(phone, [
    `Hello ${p.party},`, `${p.type}: ${money(p.amount)}`, `Date: ${p.date}`, `Method: ${p.method}`,
    p.reference && `Reference: ${p.reference}`, `Status: ${p.status}`,
  ]);