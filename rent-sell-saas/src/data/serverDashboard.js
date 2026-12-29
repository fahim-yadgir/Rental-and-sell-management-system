import { useEffect, useState } from "react";
import { api } from "../api/client";

const METHODS = { Cash: "cash", Online: "online", UPI: "upi", Card: "card", "Bank Transfer": "bank" };

// One request for the owner's dashboard figures
export function useServerDashboard(active, { from, to }, method, onError) {
  const [data, setData] = useState(null);
  useEffect(() => {
    if (!active) return;
    let current = true;
    const params = new URLSearchParams({
      from: from ?? "", to: to ?? "", method: METHODS[method] ?? "all",
      today: new Date().toLocaleDateString("en-CA"), tz: -new Date().getTimezoneOffset(),
    });
    api(`/dashboard?${params}`)
      .then((result) => current && (setData(result), onError("")))
      .catch((error) => current && onError(error.message));
    return () => { current = false; };
  }, [active, from, to, method]);
  return data;
}