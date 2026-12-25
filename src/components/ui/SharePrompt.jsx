import { planHasExtras } from "../../utils/permissions";
import Modal from "./Modal";
import WhatsAppButton from "./WhatsAppButton";
import { btnSecondary } from "./classes";

// Shown after something is saved. data = { phone, message } or null.
export default function SharePrompt({ data, onClose }) {
  if (!planHasExtras() || !data || String(data.phone ?? "").replace(/\D/g, "").length < 10) return null;

  return (
    <Modal title="Saved successfully" subtitle="Send the details on WhatsApp?" size="sm" onClose={onClose}>
      <pre className="mb-4 max-h-60 overflow-y-auto rounded-lg bg-slate-50 p-3 font-sans text-xs whitespace-pre-wrap text-slate-600">
        {data.message}
      </pre>
      <div className="flex justify-end gap-2.5">
        <button type="button" className={btnSecondary} onClick={onClose}>Not now</button>
        <span onClick={onClose}>
          <WhatsAppButton phone={data.phone} message={data.message} label="Send on WhatsApp" />
        </span>
      </div>
    </Modal>
  );
}