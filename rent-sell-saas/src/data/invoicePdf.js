import { billBusiness } from "./shop";

// The bill is drawn on a canvas, so the browser shapes ₹, Hindi and Marathi correctly.
// That picture is then saved as the PDF. It is made here: no server request.
const WIDTH = 595;
const HEIGHT = 842;
const SCALE = 2;
const FONT = '"Noto Sans", "Noto Sans Devanagari", "Nirmala UI", Mangal, Arial, sans-serif';
const money = (value) => `₹${Number(value || 0).toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

async function makePdf({ settings, title, number, date, customer, phone, extra, columns, rows, totals }) {
  const { jsPDF } = await import("jspdf"); // loaded only on the first download
  await document.fonts.ready;
  const shop = billBusiness(settings);
  const pages = [];
  let ctx, y;
  const newPage = () => {
    const canvas = document.createElement("canvas");
    canvas.width = WIDTH * SCALE;
    canvas.height = HEIGHT * SCALE;
    ctx = canvas.getContext("2d");
    ctx.scale(SCALE, SCALE);
    ctx.fillStyle = "#fff";
    ctx.fillRect(0, 0, WIDTH, HEIGHT);
    ctx.fillStyle = "#111";
    pages.push(canvas);
    y = 50;
  };
  const text = (value, x, size = 10, bold = false, maxWidth = WIDTH - x - 40) => {
    ctx.font = `${bold ? "bold " : ""}${size}px ${FONT}`;
    ctx.fillText(String(value ?? ""), x, y, maxWidth);
  };
  const next = (gap = 17) => {
    y += gap;
    if (y > HEIGHT - 50) newPage();
  };
  const line = (color = "#d6d6d6", height = 1) => {
    ctx.fillStyle = color;
    ctx.fillRect(40, y, WIDTH - 80, height);
    ctx.fillStyle = "#111";
  };
  const band = (x, width) => {
    ctx.fillStyle = "#f3f4f6";
    ctx.fillRect(x, y - 14, width, 22);
    ctx.fillStyle = "#111";
  };
  const right = (value, size = 10, bold = false) => {
    ctx.textAlign = "right";
    text(value, WIDTH - 46, size, bold, 190);
    ctx.textAlign = "left";
  };
  const row = (cells, bold) => {
    text(cells[0], 46, 10, bold, 260);
    [360, 455, WIDTH - 46].forEach((x, i) => {
      ctx.textAlign = "right";
      text(cells[i + 1], x, 10, bold, 80);
    });
    ctx.textAlign = "left";
  };

  newPage();
  // Header: logo or shop name on the left, document title on the right
  let logoShown = false;
  if (settings.invoice?.showLogo && shop.logo?.startsWith("data:image/")) {
    const image = new Image();
    image.src = shop.logo;
    await image.decode().then(() => {
      const scale = Math.min(140 / image.width, 46 / image.height);
      ctx.drawImage(image, 40, 34, image.width * scale, image.height * scale);
      logoShown = true;
    }).catch(() => {}); // a broken logo must not stop the bill
  }
  y = 62; right(title.toUpperCase(), 20, true);
  y = logoShown ? 100 : 62;
  text(shop.name, 40, logoShown ? 12 : 18, true, 280); next(17);
  for (const value of [
    [shop.address, shop.city, shop.state, shop.pincode].filter(Boolean).join(", "),
    [shop.phone, shop.email].filter(Boolean).join(" | "),
    settings.invoice?.showGst && shop.gstin ? `GSTIN: ${shop.gstin}` : "",
  ].filter(Boolean)) { text(value, 40, 9, false, 320); next(14); }
  next(6); line("#111", 2); next(24);

  // Who is billed, and the bill's details beside it
  const due = totals.find(([label]) => label === "Balance")[1];
  const paidSoFar = totals.find(([label]) => label === "Paid")[1];
  const left = ["BILL TO", customer, phone, extra ?? ""];
  const details = [
    ["Number", number], ["Date", date],
    ["Status", due <= 0 ? "Paid" : paidSoFar > 0 ? "Partly paid" : "Unpaid"], ["Balance due", money(due)],
  ];
  details.forEach(([label, value], i) => {
    text(left[i], 40, i === 0 ? 9 : 10, i < 2, 290);
    text(label, 350, 10, false, 80); right(value, 10, i === 3);
    next();
  });
  next(20);

  const header = () => { band(40, WIDTH - 80); row(columns, true); next(22); };
  header();
  for (const cells of rows) {
    const before = pages.length;
    if (y > HEIGHT - 70) newPage();
    if (pages.length > before) header();
    row([cells[0], cells[1] ?? "", cells[2] ?? "", cells[3] ?? ""]);
    y += 9; line(); next(17);
  }

  // Keep the totals together on one page
  if (y + totals.length * 20 > HEIGHT - 80) newPage();
  next(6);
  for (const [label, value, bold] of totals) {
    if (bold) band(340, WIDTH - 380);
    text(label, 350, 10, bold, 100); right(money(value), 10, bold); next(20);
  }

  next(24); line(); next(20);
  ctx.textAlign = "center";
  text(settings.invoice?.footer || "Thank you for your business.", WIDTH / 2, 10, false, WIDTH - 80);
  ctx.textAlign = "left";

  const doc = new jsPDF({ unit: "pt", format: "a4", compress: true });
  pages.forEach((canvas, i) => {
    if (i) doc.addPage();
    doc.addImage(canvas.toDataURL("image/jpeg", 0.92), "JPEG", 0, 0, WIDTH, HEIGHT);
  });
  return new File([doc.output("blob")], `${number}.pdf`, { type: "application/pdf" });
}

const save = (file) => {
  const link = document.createElement("a");
  link.href = URL.createObjectURL(file);
  link.download = file.name;
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 1000);
};

// WhatsApp links cannot carry a file. Phones (and some computers) can share the PDF itself
// through the share menu. Elsewhere the PDF is saved and the chat opened, to attach it by hand.
async function share(file, phone) {
  if (navigator.canShare?.({ files: [file] })) {
    try {
      await navigator.share({ files: [file], title: file.name });
      return "";
    } catch (error) {
      if (error.name === "AbortError") return "";
      if (error.name === "NotAllowedError") return "Press the WhatsApp button once more.";
    }
  }
  save(file);
  const digits = String(phone ?? "").replace(/\D/g, "").slice(-10);
  window.open(`https://wa.me/${digits.length === 10 ? `91${digits}` : ""}`, "_blank", "noopener");
  return "PDF downloaded. Attach it in the WhatsApp chat.";
}

const itemRows = (items, price, days) => items.flatMap((item) => [
  [item.name, item.quantity, money(item[price]), money(item[price] * item.quantity * days)],
  ...(item.returnedQty ? [[`Returned: ${item.returnedQty}`]] : []),
]);

const saleBill = (sale, settings) => makePdf({
  settings, title: "Invoice", number: sale.id, date: sale.date, customer: sale.customer, phone: sale.phone,
  columns: ["Product", "Qty", "Price", "Amount"],
  rows: itemRows(sale.items, "price", 1),
  totals: [
    ["Subtotal", sale.subtotal ?? sale.total], ["Discount", sale.discount],
    [sale.taxIncluded ? "Tax (included)" : "Tax", sale.tax], ["Total", sale.total, true],
    ["Paid", sale.paid], ["Balance", sale.total - sale.paid, true],
  ],
});

function rentalBill(rental, settings) {
  const days = Math.max(1, Math.round((new Date(rental.returnDate) - new Date(rental.startDate)) / 86_400_000) || 1);
  return makePdf({
    settings, title: "Rental invoice", number: rental.id, date: rental.date, customer: rental.customer, phone: rental.phone,
    extra: `Rental period: ${rental.startDate} to ${rental.returnDate} (${days} day${days > 1 ? "s" : ""})`,
    columns: ["Product", "Qty", "Rate / day", "Amount"],
    rows: itemRows(rental.items, "rate", days),
    totals: [
      ["Subtotal", rental.subtotal], ["Discount", rental.discount],
      [rental.taxIncluded ? "Tax (included)" : "Tax", rental.tax],
      ...(rental.lateFee ? [["Late fee", rental.lateFee]] : []),
      ["Deposit", rental.deposit], ["Total with deposit", rental.total, true],
      ["Paid", rental.paid], ["Balance", rental.cancelled ? 0 : rental.total - rental.paid, true],
    ],
  });
}

export const downloadInvoice = async (sale, settings) => save(await saleBill(sale, settings));
export const downloadRentalInvoice = async (rental, settings) => save(await rentalBill(rental, settings));
export const shareInvoice = async (sale, settings, to = sale.phone) => share(await saleBill(sale, settings), to);
export const shareRentalInvoice = async (rental, settings, to = rental.phone) => share(await rentalBill(rental, settings), to);