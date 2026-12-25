import { storageKey, branchKey } from "./store";
import { getCurrentPlan } from "../utils/permissions";
import { initialPlans } from "./plans";
import { initialProducts, initialSales, initialRentals, initialExpenses, initialStaff } from "./sampleData";

const read = (key, fallback) => {
  try {
    return JSON.parse(localStorage.getItem(key)) ?? fallback;
  } catch {
    return fallback;
  }
};

const BRANCH_LISTS = [
  "products", "customers", "suppliers", "sales", "rentals",
  "purchases", "expenses", "payments", "customerActivities",
];

const listKey = () => `${storageKey("settings")}:branches`;

// The main branch has id "" and is saved in the list only once it is edited
export const getBranches = () => {
  const saved = read(listKey(), []);
  return [{ id: "", name: "Main branch", ...saved.find((b) => b.id === "") }, ...saved.filter((b) => b.id !== "")];
};
export const activeBranch = () => {
  const user = read("rent_sell_user", null);
  return user?.role === "staff" ? user.branchId ?? "" : read(`${storageKey("settings")}:activeBranch`, "");
};

// Total branches including the main one. A plan value of 0 means no limit.
export function getBranchLimit() {
  const plan = getCurrentPlan();
  const saved = read("rentsell:platformPlans", initialPlans).find((p) => p.name === plan);
  return saved ? saved.branches || Infinity : 1;
}

export function switchBranch(id) {
  localStorage.setItem(`${storageKey("settings")}:activeBranch`, JSON.stringify(id));
  window.location.assign("/dashboard");
}

// A new branch starts with empty records
export function addBranch(name) {
  const id = `br${Date.now()}`;
  localStorage.setItem(listKey(), JSON.stringify([...read(listKey(), []), { id, name }]));
  for (const list of BRANCH_LISTS) localStorage.setItem(branchKey(list, id), "[]");
  localStorage.setItem(branchKey("alert-state", id), "{}");
  switchBranch(id);
}

// Read or write one branch's list without switching to it. Staff are shared.
const keyOf = (name, id) => (id ? branchKey(name, id) : branchKey(name, "").slice(0, -1));
const samples = { products: initialProducts, sales: initialSales, rentals: initialRentals, expenses: initialExpenses, staff: initialStaff };
export const readList = (name, id) => read(keyOf(name, id), samples[name] ?? []);

export function writeList(name, id, list) {
  localStorage.setItem(keyOf(name, id), JSON.stringify(list));
  // Lets the app's store reload this list
  window.dispatchEvent(new StorageEvent("storage", { key: keyOf(name, id) }));
}

export function saveBranch(id, { name, address, phone }) {
  const details = { id, name: name.trim(), address: address.trim(), phone: phone.trim() };
  const others = read(listKey(), []);
  const next = others.some((b) => b.id === id) ? others.map((b) => (b.id === id ? details : b)) : [details, ...others];
  localStorage.setItem(listKey(), JSON.stringify(next));
}

export function deleteBranch(id) {
  localStorage.setItem(listKey(), JSON.stringify(read(listKey(), []).filter((b) => b.id !== id)));
  for (const list of [...BRANCH_LISTS, "alert-state"]) localStorage.removeItem(branchKey(list, id));
  writeList("staff", "", readList("staff", "").map((m) => (m.branchId === id ? { ...m, branchId: "" } : m)));
  if (activeBranch() === id) switchBranch("");
  else window.location.reload();
}