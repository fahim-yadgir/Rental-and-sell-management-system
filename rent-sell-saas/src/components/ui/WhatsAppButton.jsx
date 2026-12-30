import { useState } from "react";
import { createPortal } from "react-dom";
import { MessageCircle, Send, X } from "lucide-react";
import { openWhatsApp } from "../../utils/openWhatsApp";
import { useStored } from "../../data/store";
import { defaultSettings, initialStaff } from "../../data/sampleData";
import { useAuth } from "../../context/AuthContext";
import { useShopSettings } from "../../data/serverShop";

// Shows the ready message, then opens WhatsApp with it. The user presses Send there.
// "option" is the Settings switch that controls this button.
export default function WhatsAppButton({ phone, option, message = "Hello,", title = "Message", label, className = "" }) {
  const [draft, setDraft] = useState(null); // the open box: { phone, text }
  const { user } = useAuth();
  const [staff] = useStored("staff", initialStaff);
  const [savedSettings] = useStored("settings", defaultSettings);
  const settings = useShopSettings(savedSettings);
  const { whatsapp, business } = settings;

  let number = String(phone ?? "").replace(/\D/g, "").replace(/^0+/, "");
  if (number.length === 10) number = `91${number}`; // Indian mobile without country code

  if ((option && whatsapp?.[option] === false) || number.length < 11) return null;

  // Signed by whoever is logged in: their login number, else the saved one
  const member = user?.role === "staff" ? staff.find((s) => s.email?.toLowerCase() === user.email.toLowerCase()) : null;
  const sender = user?.role === "staff" ? member?.name || user.name || "Staff" : business.owner;
  const senderPhone = user?.phone || member?.phone || (user?.role === "owner" ? business.phone || whatsapp?.number : "");

  const text = `${message}\n\n- ${sender}, ${business.name}${senderPhone ? `\nContact: ${senderPhone}` : ""}`;

  const send = () => {
    openWhatsApp(draft.phone, draft.text);
    setDraft(null);
  };
  const field = "mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-800";

  return (
    <>
      <button
        type="button"
        onClick={(event) => {
          event.stopPropagation();
          setDraft({ phone: `+${number}`, text });
        }}
        title={label || title || "WhatsApp"}
        aria-label={label || "WhatsApp"}
        className={
          label
            ? `inline-flex cursor-pointer items-center justify-center gap-2 rounded-lg border-0 bg-green-600 px-4 py-2.5 text-[13px] font-semibold text-white hover:bg-green-700 ${className}`
            : `inline-flex size-8 cursor-pointer items-center justify-center rounded-md border-0 bg-transparent text-green-600 hover:bg-green-50 ${className}`
        }
      >
        <MessageCircle size={16} />
        {label}
      </button>

      {draft && createPortal(
        <div className="fixed inset-0 z-[1000] flex items-center justify-center bg-black/50 p-4" onClick={(event) => event.stopPropagation()}>
          <div role="dialog" aria-modal="true" aria-label="Send WhatsApp message" className="w-full max-w-lg rounded-2xl bg-white p-5 text-left font-normal shadow-xl">
            <div className="mb-4 flex items-start justify-between">
              <div>
                <h3 className="m-0 text-lg font-bold text-slate-900">Send WhatsApp Message</h3>
                <p className="m-0 text-sm text-slate-500">{title}</p>
              </div>
              <button type="button" aria-label="Close" onClick={() => setDraft(null)} className="cursor-pointer rounded-lg border-0 bg-red-50 p-2 text-red-600">
                <X size={16} />
              </button>
            </div>
            <label className="block text-sm font-semibold text-slate-600">
              WhatsApp Number
              <input type="tel" value={draft.phone} onChange={(e) => setDraft({ ...draft, phone: e.target.value })} className={field} />
            </label>
            <label className="mt-3 block text-sm font-semibold text-slate-600">
              Message
              <textarea rows={9} value={draft.text} onChange={(e) => setDraft({ ...draft, text: e.target.value })} className={`${field} resize-y`} />
            </label>
            <div className="mt-4 flex justify-end gap-3">
              <button type="button" onClick={() => setDraft(null)} className="cursor-pointer rounded-lg border-0 bg-transparent px-4 py-2 text-sm font-semibold text-slate-600">Cancel</button>
              <button type="button" onClick={send} disabled={draft.phone.replace(/\D/g, "").length < 10} className="inline-flex cursor-pointer items-center gap-2 rounded-lg border-0 bg-green-600 px-4 py-2 text-sm font-semibold text-white disabled:opacity-50">
                <Send size={15} /> Open WhatsApp
              </button>
            </div>
          </div>
        </div>,
        document.body,
      )}
    </>
  );
}