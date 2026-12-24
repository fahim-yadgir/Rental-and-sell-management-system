import { useEffect, useState } from "react";
import Modal from "./Modal";
import { btnPrimary, btnSecondary } from "./classes";

let open = null;

// Use as: if (!(await askConfirm("Delete this?"))) return;
export const askConfirm = (message) =>
  new Promise((resolve) => (open ? open({ message, resolve }) : resolve(false)));

// Mounted once in main.jsx, shows the confirmation popup
export default function ConfirmHost() {
  const [request, setRequest] = useState(null);

  useEffect(() => {
    open = setRequest;
    return () => {
      open = null;
    };
  }, []);

  if (!request) return null;

  const answer = (ok) => {
    request.resolve(ok);
    setRequest(null);
  };

  return (
    // Above every other popup, including the product forms (z-1100)
    <div className="relative z-[1300]">
      <Modal title="Please confirm" size="sm" onClose={() => answer(false)}>
        <p className="mb-5 text-sm text-slate-600">{request.message}</p>
        <div className="flex justify-end gap-2.5">
          <button type="button" className={btnSecondary} onClick={() => answer(false)} autoFocus>Cancel</button>
          <button type="button" className={btnPrimary} onClick={() => answer(true)}>Yes, continue</button>
        </div>
      </Modal>
    </div>
  );
}