import { useEffect, useState } from "react";
import { onBusy } from "../../api/client";

const spinner = "inline-block animate-spin rounded-full border-solid border-blue-200 border-t-blue-600 motion-reduce:animate-none";

// Shown while a page is being opened
export function PageLoader() {
  return (
    <div role="status" className="grid min-h-[50vh] place-items-center">
      <span className={`${spinner} size-10 border-4`} />
      <span className="sr-only">Loading…</span>
    </div>
  );
}

// Small spinner while data is loading or saving. Quick requests don't show it
export function BusyIndicator() {
  const [busy, setBusy] = useState(false);
  const [show, setShow] = useState(false);
  useEffect(() => onBusy(setBusy), []);
  useEffect(() => {
    if (!busy) return setShow(false);
    const timer = setTimeout(() => setShow(true), 250);
    return () => clearTimeout(timer);
  }, [busy]);

  return show ? (
    <div role="status" className="pointer-events-none fixed top-[72px] left-1/2 z-[1100] flex -translate-x-1/2 items-center gap-2 rounded-full bg-white px-4 py-2 text-xs font-semibold text-slate-700 shadow-lg">
      <span className={`${spinner} size-4 border-2`} /> Loading…
    </div>
  ) : null;
}