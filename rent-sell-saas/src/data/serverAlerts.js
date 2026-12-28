// Alerts worked out by the server from live records
import { useEffect, useState } from "react";
import { api } from "../api/client";

export function useServerAlerts(active) {
  const [alerts, setAlerts] = useState([]);

  useEffect(() => {
    if (!active) return;
    let stopped = false;
    // Skipped while the tab is hidden, to save database reads
    const load = () =>
      !document.hidden &&
      api("/alerts")
        .then(({ items }) => !stopped && setAlerts(items))
        .catch(() => {});
    load();
    const timer = setInterval(load, 5 * 60_000);
    return () => {
      stopped = true;
      clearInterval(timer);
    };
  }, [active]);

  return active ? alerts : [];
}