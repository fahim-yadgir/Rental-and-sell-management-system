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

export function getCurrentPlan() {
  try {
    const raw = localStorage.getItem("rent_sell_subscription");
    const saved = raw ? JSON.parse(raw) : null;
    const plan = typeof saved === "string" ? saved : saved?.plan;

    return PLAN_STAFF_LIMITS[plan] ? plan : "Basic";
  } catch {
    return "Basic";
  }
}

export function getStaffLimit(plan = getCurrentPlan()) {
  return PLAN_STAFF_LIMITS[plan] ?? PLAN_STAFF_LIMITS.Basic;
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