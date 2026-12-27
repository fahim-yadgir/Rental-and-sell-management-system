import { MessageCircle } from "lucide-react";
import { useStored } from "../../data/store";
import { defaultSettings, initialStaff } from "../../data/sampleData";
import { planHasExtras } from "../../utils/permissions";
import { useAuth } from "../../context/AuthContext";
import { useShopSettings } from "../../data/serverShop";

// Opens WhatsApp with the message typed in. The user presses Send there.
// "option" is the Settings switch that controls this button.
export default function WhatsAppButton({ phone, option, message = "Hello,", label, className = "" }) {
  const { user } = useAuth();
  const [staff] = useStored("staff", initialStaff);
  const [savedSettings] = useStored("settings", defaultSettings);
  const settings = useShopSettings(savedSettings);
  const { whatsapp, business } = settings;

  let number = String(phone ?? "").replace(/\D/g, "").replace(/^0+/, "");
  if (number.length === 10) number = `91${number}`; // Indian mobile without country code

  if (!planHasExtras() || (option && whatsapp?.[option] === false) || number.length < 11) return null;

  // Signed by whoever is logged in: their login number, else the saved one
  const member = user?.role === "staff" ? staff.find((s) => s.email?.toLowerCase() === user.email.toLowerCase()) : null;
  const sender = user?.role === "staff" ? member?.name || user.name || "Staff" : business.owner;
  const senderPhone = user?.phone || member?.phone || (user?.role === "owner" ? business.phone || whatsapp?.number : "");

  const text = `${message}\n\n- ${sender}, ${business.name}${senderPhone ? `\nContact: ${senderPhone}` : ""}`;

  return (
    <a
      href={`https://wa.me/${number}?text=${encodeURIComponent(text)}`}
      target="_blank"
      rel="noopener noreferrer"
      title={label || "WhatsApp"}
      aria-label={label || "WhatsApp"}
      className={
        label
          ? `inline-flex items-center justify-center gap-2 rounded-lg bg-green-600 px-4 py-2.5 text-[13px] font-semibold text-white hover:bg-green-700 ${className}`
          : `inline-flex size-8 items-center justify-center rounded-md text-green-600 hover:bg-green-50 ${className}`
      }
    >
      <MessageCircle size={16} />
      {label}
    </a>
  );
}