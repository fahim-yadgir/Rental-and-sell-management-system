import { useState } from "react";

// Ready messages for one bill. WhatsApp opens with the text filled in, and you press Send.
const TEMPLATES = {
  "Fees / balance due": (b) => `Hello ${b.name}, ₹${b.due} is pending for ${b.number} at ${b.shop}. Please pay soon. Thank you.`,
  "Return reminder": (b) => `Hello ${b.name}, please return the items of ${b.number} by ${b.date}. - ${b.shop}`,
  "Overdue": (b) => `Hello ${b.name}, the return for ${b.number} was due on ${b.date}. Please return it soon. - ${b.shop}`,
  "Thank you": (b) => `Hello ${b.name}, thank you for choosing ${b.shop}. Your bill ${b.number} is ₹${b.total}.`,
};

export default function MessageTemplates({ bill, phoneInput }) {
  const [name, setName] = useState("Fees / balance due");
  const open = () => {
    const digits = (document.getElementById(phoneInput)?.value ?? "").replace(/\D/g, "").slice(-10);
    const chat = digits.length === 10 ? `91${digits}` : "";
    window.open(`https://wa.me/${chat}?text=${encodeURIComponent(TEMPLATES[name](bill))}`, "_blank", "noopener");
  };
  const names = Object.keys(TEMPLATES).filter((key) => bill.date || !["Return reminder", "Overdue"].includes(key));

  return (
    <span className="inline-flex gap-1">
      <select aria-label="Message template" value={name} onChange={(e) => setName(e.target.value)} className="rounded-md border border-slate-300 px-2 py-2 text-xs">
        {names.map((key) => <option key={key}>{key}</option>)}
      </select>
      <button type="button" onClick={open} className="rounded-md bg-green-600 px-3 py-2 text-xs font-semibold text-white">WhatsApp</button>
    </span>
  );
}