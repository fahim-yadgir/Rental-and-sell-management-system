// Staff from the backend, shaped like the Staff page expects
import { useCallback, useEffect, useState } from "react";
import { api } from "../api/client";
import { loadBranches } from "./serverBranch";
import { useAuth } from "../context/AuthContext";

// The actions the server accepts; it rejects anything else
const crud = ["view", "create", "edit"];
const ALLOWED = {
  dashboard: ["view"], products: crud, sales: [...crud, "collectPayment"],
  rentals: [...crud, "collectPayment", "returnRental"], customers: crud, purchases: crud,
  expenses: crud, payments: crud, reports: ["view"], notifications: ["view"],
};
const clean = (permissions = {}) => {
  const result = Object.fromEntries(
    Object.entries(ALLOWED).map(([module, actions]) => [
      module,
      Object.fromEntries(actions.map((action) => [action, !!permissions[module]?.[action]])),
    ])
  );
  // Creating a bill looks up or adds the customer, so it needs these two
  if (result.sales.create || result.rentals.create) Object.assign(result.customers, { view: true, create: true });
  return result;
};

const fromServer = (m) => ({
  id: m.id, name: m.name, email: m.email, phone: m.phone ?? "", permissions: m.permissions,
  branchIds: m.branchIds, role: "Staff", status: m.status === "active" ? "Active" : "Inactive",
  joined: "-", lastActive: "-",
});

async function send(path, method, body) {
  const { csrfToken } = await api("/auth/me");
  return api(path, { method, body, csrf: csrfToken });
}

export function useServerStaff(onError) {
  const { user } = useAuth();
  const active = !!user?.server && user.role === "owner";
  const [staff, setStaff] = useState([]);

  const [branches, setBranches] = useState([]);
  const [currentBranch, setCurrentBranch] = useState("");

  const load = useCallback(async () => {
    const found = await loadBranches();
    setBranches(found.branches);
    setCurrentBranch(found.branchId);
    setStaff((await api("/staff")).map(fromServer));
  }, []);

  useEffect(() => {
    if (active) load().catch((error) => onError(error.message));
  }, [active, load]);

  async function save(form, editing) {
    if (form.branchIds && !form.branchIds.length) throw new Error("Choose at least one branch.");
    const body = {
      name: form.name.trim(), phone: form.phone.trim(), permissions: clean(form.permissions),
      ...(form.branchIds && { branchIds: form.branchIds }),
    };
    if (editing) {
      // The server does not allow the email to be changed
      await send(`/staff/${editing.id}`, "PATCH", body);
    } else {
      const { branchId } = await loadBranches();
      await send("/staff", "POST", { branchIds: [branchId], ...body, email: form.email.trim().toLowerCase() });
    }
    await load();
  }

  async function setStatus(member, status) {
    await send(`/staff/${member.id}`, "PATCH", { status: status.toLowerCase() });
    await load();
  }

  return { active, staff, branches, currentBranch, save, setStatus };
}