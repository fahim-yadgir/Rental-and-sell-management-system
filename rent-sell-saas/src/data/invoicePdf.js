import { billBusiness } from "./shop";

// The built-in PDF font has only Latin letters, so anything else prints as "?"
const safe = (text) => String(text ?? "").replace(/[^\x20-\x7E\xA0-\xFF]/g, "?");
const money = (value) => `Rs. ${Number(value || 0).toFixed(2)}`;

// Made in the browser from the bill already on screen: no server request
export async function downloadInvoice(sale, settings) {
  const { jsPDF } = await import("jspdf"); // loaded only on the first download
  const doc = new jsPDF({ unit: "pt", format: "a4" });
  const shop = billBusiness(settings);
  let y = 50;
  const text = (value, x, size = 10, style = "normal") => {
    doc.setFont("helvetica", style).setFontSize(size).text(safe(value), x, y);
  };
  const next = (gap = 16) => {
    y += gap;
    if (y > 790) { doc.addPage(); y = 50; }
  };

  text(shop.name, 50, 18, "bold"); next(20);
  for (const line of [
    [shop.address, shop.city, shop.state, shop.pincode].filter(Boolean).join(", "),
    [shop.phone, shop.email].filter(Boolean).join(" | "),
    settings.invoice?.showGst && shop.gstin ? `GSTIN: ${shop.gstin}` : "",
  ].filter(Boolean)) { text(line, 50); next(); }
  next(10);
  text(`Invoice ${sale.id}`, 50, 13, "bold"); text(sale.date, 460); next();
  text(`Bill to: ${sale.customer} ${sale.phone}`, 50); next(28);

  text("Product", 50, 10, "bold"); text("Qty", 320, 10, "bold"); text("Price", 370, 10, "bold"); text("Amount", 460, 10, "bold"); next();
  for (const item of sale.items) {
    text(String(item.name).slice(0, 48), 50); text(item.quantity, 320);
    text(money(item.price), 370); text(money(item.price * item.quantity), 460); next();
    if (item.returnedQty) { text(`Returned: ${item.returnedQty}`, 60); next(); }
  }
  next(10);
  for (const [label, value, style] of [
    ["Subtotal", sale.subtotal ?? sale.total], ["Discount", sale.discount],
    [sale.taxIncluded ? "Tax (included)" : "Tax", sale.tax], ["Total", sale.total, "bold"],
    ["Paid", sale.paid], ["Balance", sale.total - sale.paid, "bold"],
  ]) {
    text(label, 350, 10, style); text(money(value), 460, 10, style); next();
  }
  doc.save(`${sale.id}.pdf`);
}