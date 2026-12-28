import { storageKey } from "../data/store";
export const PLAN_STAFF_LIMITS = {
  Basic: 2,
  Plus: 5,
  Pro: 10,
  Business: 25,
};

export const STAFF_MODULES = [
  { key: "dashboard", label: "Dashboard", actions: ["view"] },
  {
    key: "products",
    label: "Products & Inventory",
    actions: ["view", "create", "edit"],
  },
  {
    key: "sales",
    label: "Sales",
    actions: ["view", "create", "edit", "collectPayment"],
  },
  {
    key: "rentals",
    label: "Rentals",
    actions: ["view", "create", "edit", "collectPayment", "returnRental"],
  },
  {
    key: "customers",
    label: "Customers",
    actions: ["view", "create", "edit"],
  },
  {
    key: "purchases",
    label: "Purchases",
    actions: ["view", "create", "edit"],
  },
  {
    key: "expenses",
    label: "Expenses",
    actions: ["view", "create", "edit"],
  },
  {
    key: "payments",
    label: "Payments",
    actions: ["view", "create", "edit"],
  },
  { key: "reports", label: "Reports & Analytics", actions: ["view"] },
  { key: "notifications", label: "Notifications", actions: ["view"] },
];

export const ACTION_LABELS = {
  view: "View",
  create: "Create",
  edit: "Edit",
  collectPayment: "Collect Payment",
  returnRental: "Process Return",
};

export function emptyStaffPermissions() {
  return Object.fromEntries(
    STAFF_MODULES.map(({ key, actions }) => [
      key,
      Object.fromEntries(actions.map((action) => [action, false])),
    ])
  );
}

// Data saved by the app in this browser
function readSaved(key) {
  try {
    return JSON.parse(localStorage.getItem(storageKey(key)));
  } catch {
    return null;
  }
}

// The shop is matched by business name. Only an unexpired Active or Trial
// subscription counts; otherwise the shop is on Basic.
export function getSubscription(shopName = readSaved("settings")?.business?.name) {
  const account = JSON.parse(localStorage.getItem("rent_sell_user") ?? "null");
  if (account?.server && account.plan) return account.plan;
  const shop = (shopName ?? "").trim().toLowerCase();
  const today = new Date().toLocaleDateString("en-CA");

  return (readSaved("subscriptions") ?? []).find(
    (item) =>
      ["Active", "Trial"].includes(item.status) &&
      item.shop.trim().toLowerCase() === shop &&
      (!item.expiryDate || item.expiryDate >= today)
  );
}

export function getCurrentPlan(shopName) {
  return getSubscription(shopName)?.plan ?? "Basic";
}

export function getStaffLimit(plan = getCurrentPlan()) {
  const account = JSON.parse(localStorage.getItem("rent_sell_user") ?? "null");
  if (account?.server && account.staffLimit !== undefined && plan === account.plan?.plan) return account.staffLimit;
  // A limit the super admin set for this shop wins over the plan's limit
  const name = (readSaved("settings")?.business?.name ?? "").trim().toLowerCase();
  const shop = (readSaved("shops") ?? []).find((item) => item.name.trim().toLowerCase() === name);
  if (shop?.staffLimit !== undefined && shop.staffLimit !== "") return Number(shop.staffLimit);

  const saved = (readSaved("platformPlans") ?? []).find((item) => item.name === plan);

  return saved?.staffLimit ?? PLAN_STAFF_LIMITS[plan] ?? PLAN_STAFF_LIMITS.Basic;
}

export function hasPermission(user, module, action = "view") {
  if (!user) return false;

  if (user.role === "owner" || user.role === "super-admin") {
    return true;
  }

  if (user.role !== "staff") return false;

  return user.permissions?.[module]?.[action] === true;
}

export function moduleForPath(pathname = "") {
  const path = pathname.replace(/^\/+/, "").split("/")[0];

  const routeMap = {
    dashboard: "dashboard",
    products: "products",
    sales: "sales",
    "sales-billing": "sales",
    rentals: "rentals",
    "rental-billing": "rentals",
    contacts: "customers",
    customers: "customers",
    purchases: "purchases",
    spending: "expenses",
    expenses: "expenses",
    payments: "payments",
    reports: "reports",
    alerts: "notifications",
  };

  return routeMap[path] || null;
}

export function getFirstAllowedPath(user) {
  const paths = [
    ["/dashboard", "dashboard"],
    ["/products", "products"],
    ["/sales", "sales"],
    ["/rentals", "rentals"],
    ["/contacts", "customers"],
    ["/purchases", "purchases"],
    ["/spending", "expenses"],
    ["/payments", "payments"],
    ["/reports", "reports"],
    ["/alerts", "notifications"],
  ];

  return (
    paths.find(([path, module]) => hasPermission(user, module, "view"))?.[0] ||
    null
  );
}

// The actions the staff screens really have. The owner ticks these on the Staff page.
export const STAFF_SCREENS = [
  { key: "dashboard", label: "Dashboard", actions: ["view"] },
  { key: "products", label: "Products", actions: ["view"] },
  { key: "sales", label: "Sales", actions: ["view", "create", "collectPayment"] },
  { key: "rentals", label: "Rentals", actions: ["view", "create", "collectPayment", "returnRental"] },
  { key: "notifications", label: "Alerts", actions: ["view"] },
];

// Used until the owner changes them: everything is allowed
export function standardStaffPermissions() {
  return Object.fromEntries(
    STAFF_SCREENS.map(({ key, actions }) => [key, Object.fromEntries(actions.map((a) => [a, true]))])
  );
}

// Alerts and WhatsApp are not part of the Basic plan
export function planHasExtras() {
  // Signed-in owners and staff carry the plan features the server reported
  try {
    const user = JSON.parse(localStorage.getItem("rent_sell_user"));
    if (user?.server && (user.role === "staff" || user.features)) return !!user.features?.includes("alerts");
  } catch {
    // fall through to the saved subscription
  }
  return getCurrentPlan() !== "Basic";
}