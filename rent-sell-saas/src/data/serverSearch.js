// Records for the top search bar, limited to what the user may view
import { useEffect, useState } from "react";
import { fetchAll } from "./serverBranch";
import { useAuth } from "../context/AuthContext";

const empty = { products: [], customers: [], sales: [], rentals: [] };

export function useServerSearch(searching) {
  const { user } = useAuth();
  const active = !!user?.server && (user.role === "owner" || user.role === "staff");
  const [data, setData] = useState(empty);
  const [loading, setLoading] = useState(false);

  // Loaded again each time a new search starts, so new records show up
  useEffect(() => {
    if (!active || !searching) return;
    let stopped = false;
    const list = (module) =>
      user.role === "owner" || user.permissions?.[module]?.view ? fetchAll(`/${module}`).catch(() => []) : [];
    setLoading(true);
    Promise.all([list("products"), list("customers"), list("sales"), list("rentals")])
      .then(([products, customers, sales, rentals]) => {
        if (stopped) return;
        const nameOf = (id) => customers.find((c) => c.id === id)?.name ?? "Customer";
        const bill = (b) => ({ id: b.number, customer: nameOf(b.customerId) });
        setData({ products, customers, sales: sales.map(bill), rentals: rentals.map(bill) });
      })
      .finally(() => !stopped && setLoading(false));
    return () => {
      stopped = true;
    };
  }, [active, searching, user?.id]);

  return { active, loading, ...data };
}