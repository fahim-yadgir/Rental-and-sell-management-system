import { useMemo, useState } from "react";
import {
  Search,
  Plus,
  Download,
  Eye,
  Pencil,
  MoreVertical,
  X,
  CreditCard,
  Crown,
  CheckCircle,
  AlertTriangle,
  Store,
  IndianRupee,
  Trash2,
  Power,
  CalendarClock,
} from "lucide-react";

const initialPlans = [
  {
    id: "PLN001",
    name: "Basic",
    price: 499,
    billingCycle: "Monthly",
    shops: 12,
    businesses: 1,
    branches: 1,
    features: ["Inventory management", "Sales billing", "Rental management"],
    status: "Active",
  },
  {
    id: "PLN002",
    name: "Plus",
    price: 999,
    billingCycle: "Monthly",
    shops: 8,
    businesses: 1,
    branches: 5,
    features: ["All Basic features", "Advanced reports", "Priority support"],
    status: "Active",
  },
  {
    id: "PLN003",
    name: "Pro",
    price: 1999,
    billingCycle: "Monthly",
    shops: 5,
    businesses: 5,
    branches: 5,
    features: ["All Plus features", "Multiple businesses", "Advanced analytics"],
    status: "Active",
  },
  {
    id: "PLN004",
    name: "Business",
    price: 0,
    billingCycle: "Custom",
    shops: 2,
    businesses: 0,
    branches: 0,
    features: ["Custom configuration", "Dedicated support"],
    status: "Active",
  },
];

const initialSubscriptions = [
  {
    id: "SUB001",
    shop: "Royal Furniture",
    owner: "Rahul Sharma",
    plan: "Pro",
    amount: 1999,
    billingCycle: "Monthly",
    startDate: "2026-11-20",
    expiryDate: "2026-12-20",
    status: "Active",
    paymentStatus: "Paid",
  },
  {
    id: "SUB002",
    shop: "Tech Rental Hub",
    owner: "Amit Patil",
    plan: "Plus",
    amount: 999,
    billingCycle: "Monthly",
    startDate: "2026-11-25",
    expiryDate: "2026-12-25",
    status: "Active",
    paymentStatus: "Paid",
  },
  {
    id: "SUB003",
    shop: "Event Equipment Store",
    owner: "Sahil Khan",
    plan: "Basic",
    amount: 499,
    billingCycle: "Monthly",
    startDate: "2026-11-15",
    expiryDate: "2026-12-15",
    status: "Expired",
    paymentStatus: "Pending",
  },
  {
    id: "SUB004",
    shop: "Camera World",
    owner: "Neha Joshi",
    plan: "Pro",
    amount: 1999,
    billingCycle: "Monthly",
    startDate: "2026-12-01",
    expiryDate: "2027-01-01",
    status: "Active",
    paymentStatus: "Paid",
  },
  {
    id: "SUB005",
    shop: "Medical Equipment Point",
    owner: "Imran Shaikh",
    plan: "Business",
    amount: 4500,
    billingCycle: "Custom",
    startDate: "2026-12-05",
    expiryDate: "2027-01-05",
    status: "Active",
    paymentStatus: "Paid",
  },
];

const emptyPlan = {
  name: "",
  price: "",
  billingCycle: "Monthly",
  businesses: "1",
  branches: "1",
  features: "",
  status: "Active",
};

const emptySubscription = {
  shop: "",
  owner: "",
  plan: "Basic",
  amount: "",
  billingCycle: "Monthly",
  startDate: "",
  expiryDate: "",
  status: "Active",
  paymentStatus: "Pending",
};

const formatCurrency = (amount) =>
  `₹${Number(amount || 0).toLocaleString("en-IN")}`;

const formatDate = (date) => {
  if (!date) return "—";
  return new Date(`${date}T00:00:00`).toLocaleDateString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
};

const EXPIRING_SOON_DAYS = 7; // active, but ending within this many days
const WARM_EXPIRED_DAYS = 30; // expired up to this long ago = "Warm", older = "Cold"

const plural = (count) => `${count} day${count === 1 ? "" : "s"}`;

const startOfToday = () => {
  const now = new Date();
  now.setHours(0, 0, 0, 0);
  return now;
};

const daysBetween = (date, today) => {
  if (!date) return null;
  const target = new Date(`${date}T00:00:00`);
  return Math.round((target - today) / 86400000);
};

// One place that decides which state a subscription is in, based on its dates.
function getMembership(item, today) {
  const daysLeft = daysBetween(item.expiryDate, today);
  const unpaid = ["Pending", "Failed"].includes(item.paymentStatus);
  const base = { daysLeft, unpaid, expiringSoon: false };

  if (item.status === "Suspended") {
    return {
      ...base,
      state: "suspended",
      statusLabel: "Suspended",
      hint: "Access paused",
      hintClass: "text-slate-500",
    };
  }

  if (item.status === "Expired" || (daysLeft !== null && daysLeft < 0)) {
    const daysAgo = daysLeft === null ? 0 : Math.max(0, -daysLeft);
    const warm = daysAgo <= WARM_EXPIRED_DAYS;

    return {
      ...base,
      state: warm ? "warm" : "cold",
      statusLabel: warm ? "Warm Expired" : "Cold Expired",
      hint: daysAgo === 0 ? "Expired" : `Expired ${plural(daysAgo)} ago`,
      hintClass: warm ? "text-orange-600" : "text-red-600",
    };
  }

  if (daysLeft === null) {
    return {
      ...base,
      state: "active",
      statusLabel: "Active",
      hint: "No expiry date",
      hintClass: "text-slate-500",
    };
  }

  const expiringSoon = daysLeft <= EXPIRING_SOON_DAYS;

  return {
    ...base,
    expiringSoon,
    state: "active",
    statusLabel: "Active",
    hint: daysLeft === 0 ? "Expires today" : `${plural(daysLeft)} left`,
    hintClass: expiringSoon ? "text-amber-600" : "text-green-600",
  };
}

// Options for the Membership Status dropdown (counts are added when rendering).
const membershipFilters = [
  { value: "All", label: "All", test: () => true },
  { value: "DaysLeft", label: "Days Left", test: (m) => m.state === "active" },
  {
    value: "ExpiringSoon",
    label: "Expiring Soon",
    test: (m) => m.state === "active" && m.expiringSoon,
  },
  { value: "WarmExpired", label: "Warm Expired", test: (m) => m.state === "warm" },
  { value: "ColdExpired", label: "Cold Expired", test: (m) => m.state === "cold" },
  { value: "FeesRemaining", label: "Fees Remaining", test: (m) => m.unpaid },
  { value: "Suspended", label: "Suspended", test: (m) => m.state === "suspended" },
];

const inputClass =
  "w-full rounded-lg border border-slate-200 bg-white px-3 py-2.5 text-sm text-slate-700 outline-none transition placeholder:text-slate-400 focus:border-blue-500 focus:ring-2 focus:ring-blue-100";

const labelClass = "flex flex-col gap-1.5 text-sm font-medium text-slate-700";

function StatusBadge({ status }) {
  const styles = {
    Active: "bg-green-50 text-green-700 ring-green-200",
    Inactive: "bg-slate-100 text-slate-600 ring-slate-200",
    Expired: "bg-red-50 text-red-700 ring-red-200",
    Suspended: "bg-amber-50 text-amber-700 ring-amber-200",
    Paid: "bg-green-50 text-green-700 ring-green-200",
    Pending: "bg-amber-50 text-amber-700 ring-amber-200",
    Failed: "bg-red-50 text-red-700 ring-red-200",
    "Warm Expired": "bg-orange-50 text-orange-700 ring-orange-200",
    "Cold Expired": "bg-red-50 text-red-700 ring-red-200",
  };

  return (
    <span
      className={`inline-flex whitespace-nowrap rounded-full px-2.5 py-1 text-xs font-semibold ring-1 ring-inset ${
        styles[status] || styles.Inactive
      }`}
    >
      {status}
    </span>
  );
}

function Modal({ title, subtitle, onClose, children, wide = false }) {
  return (
    <div
      className="fixed inset-0 z-[2000] flex items-center justify-center overflow-y-auto bg-slate-900/50 p-4 backdrop-blur-[2px]"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div
        className={`my-auto w-full ${
          wide ? "max-w-3xl" : "max-w-xl"
        } overflow-hidden rounded-xl border border-slate-200 bg-white shadow-2xl`}
      >
        <div className="flex items-start justify-between gap-4 border-b border-slate-200 px-5 py-4 sm:px-6">
          <div>
            <h2 className="text-lg font-bold text-slate-800">{title}</h2>
            <p className="mt-1 text-sm text-slate-500">{subtitle}</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-2 text-slate-400 transition hover:bg-slate-100 hover:text-slate-700"
          >
            <X size={19} />
          </button>
        </div>
        <div className="max-h-[75vh] overflow-y-auto p-5 sm:p-6">
          {children}
        </div>
      </div>
    </div>
  );
}

export default function Subscriptions() {
  const [activeTab, setActiveTab] = useState("subscriptions");
  const [plans, setPlans] = useState(initialPlans);
  const [subscriptions, setSubscriptions] = useState(initialSubscriptions);

  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("All");
  const [planFilter, setPlanFilter] = useState("All");

  const [modal, setModal] = useState("");
  const [editingId, setEditingId] = useState(null);
  const [selectedItem, setSelectedItem] = useState(null);
  const [menuId, setMenuId] = useState(null);

  const [planForm, setPlanForm] = useState(emptyPlan);
  const [subscriptionForm, setSubscriptionForm] = useState(emptySubscription);

  const [today] = useState(startOfToday);

  // Every subscription plus its date-based membership state.
  const membershipList = useMemo(
    () =>
      subscriptions.map((item) => ({
        ...item,
        membership: getMembership(item, today),
      })),
    [subscriptions, today]
  );

  const stats = useMemo(() => {
    const active = membershipList.filter(
      (item) => item.membership.state === "active"
    ).length;

    const expired = membershipList.filter(
      (item) =>
        item.membership.state === "warm" || item.membership.state === "cold"
    ).length;

    const pending = membershipList.filter(
      (item) => item.membership.unpaid
    ).length;

    const revenue = membershipList
      .filter(
        (item) =>
          item.membership.state === "active" && item.paymentStatus === "Paid"
      )
      .reduce((sum, item) => sum + Number(item.amount || 0), 0);

    return { active, expired, pending, revenue };
  }, [membershipList]);

  // Search and plan filters apply first, so the dropdown counts match the rows you get.
  const searchedSubscriptions = membershipList.filter((item) => {
    const term = search.toLowerCase();

    const matchesSearch =
      item.shop.toLowerCase().includes(term) ||
      item.owner.toLowerCase().includes(term) ||
      item.id.toLowerCase().includes(term);

    const matchesPlan = planFilter === "All" || item.plan === planFilter;

    return matchesSearch && matchesPlan;
  });

  const membershipCounts = Object.fromEntries(
    membershipFilters.map((option) => [
      option.value,
      searchedSubscriptions.filter((item) => option.test(item.membership))
        .length,
    ])
  );

  const activeMembershipFilter =
    membershipFilters.find((option) => option.value === statusFilter) ||
    membershipFilters[0];

  const filteredSubscriptions = searchedSubscriptions.filter((item) =>
    activeMembershipFilter.test(item.membership)
  );

  const filteredPlans = plans.filter((plan) => {
    const term = search.toLowerCase();

    return (
      plan.name.toLowerCase().includes(term) ||
      plan.id.toLowerCase().includes(term)
    );
  });

  const updatePlanField = (field, value) => {
    setPlanForm((prev) => ({ ...prev, [field]: value }));
  };

  const updateSubscriptionField = (field, value) => {
    setSubscriptionForm((prev) => ({ ...prev, [field]: value }));
  };

  const openAddPlan = () => {
    setEditingId(null);
    setPlanForm(emptyPlan);
    setModal("plan");
  };

  const openEditPlan = (plan) => {
    setEditingId(plan.id);
    setPlanForm({
      name: plan.name,
      price: String(plan.price),
      billingCycle: plan.billingCycle,
      businesses: String(plan.businesses),
      branches: String(plan.branches),
      features: plan.features.join(", "),
      status: plan.status,
    });
    setModal("plan");
    setMenuId(null);
  };

  const savePlan = (event) => {
    event.preventDefault();
    if (!planForm.name.trim()) return;

    const updatedPlan = {
      id: editingId || `PLN${Date.now()}`,
      name: planForm.name.trim(),
      price: Number(planForm.price || 0),
      billingCycle: planForm.billingCycle,
      businesses: Number(planForm.businesses || 0),
      branches: Number(planForm.branches || 0),
      features: planForm.features
        .split(",")
        .map((feature) => feature.trim())
        .filter(Boolean),
      status: planForm.status,
      shops: editingId
        ? plans.find((plan) => plan.id === editingId)?.shops || 0
        : 0,
    };

    setPlans((prev) =>
      editingId
        ? prev.map((plan) => (plan.id === editingId ? updatedPlan : plan))
        : [...prev, updatedPlan]
    );

    setModal("");
    setEditingId(null);
  };

  const openAddSubscription = () => {
    setEditingId(null);
    setSubscriptionForm(emptySubscription);
    setModal("subscription");
  };

  const openEditSubscription = (item) => {
    setEditingId(item.id);
    setSubscriptionForm({
      shop: item.shop,
      owner: item.owner,
      plan: item.plan,
      amount: String(item.amount),
      billingCycle: item.billingCycle,
      startDate: item.startDate,
      expiryDate: item.expiryDate,
      status: item.status,
      paymentStatus: item.paymentStatus,
    });
    setModal("subscription");
    setMenuId(null);
  };

  const saveSubscription = (event) => {
    event.preventDefault();

    if (!subscriptionForm.shop.trim() || !subscriptionForm.owner.trim()) {
      return;
    }

    const updated = {
      id: editingId || `SUB${Date.now()}`,
      ...subscriptionForm,
      amount: Number(subscriptionForm.amount || 0),
    };

    setSubscriptions((prev) =>
      editingId
        ? prev.map((item) => (item.id === editingId ? updated : item))
        : [...prev, updated]
    );

    setModal("");
    setEditingId(null);
  };

  const deletePlan = (id) => {
    const plan = plans.find((item) => item.id === id);
    const used = subscriptions.some((item) => item.plan === plan?.name);

    if (used) {
      window.alert(
        "This plan is currently assigned to a shop. Change those subscriptions before deleting it."
      );
      return;
    }

    if (!window.confirm("Delete this subscription plan?")) return;

    setPlans((prev) => prev.filter((item) => item.id !== id));
    setMenuId(null);
  };

  const togglePlanStatus = (id) => {
    setPlans((prev) =>
      prev.map((item) =>
        item.id === id
          ? {
              ...item,
              status: item.status === "Active" ? "Inactive" : "Active",
            }
          : item
      )
    );
    setMenuId(null);
  };

  const toggleSubscriptionStatus = (id) => {
    setSubscriptions((prev) =>
      prev.map((item) =>
        item.id === id
          ? {
              ...item,
              status: item.status === "Active" ? "Suspended" : "Active",
            }
          : item
      )
    );
    setMenuId(null);
  };

  const deleteSubscription = (id) => {
    if (!window.confirm("Delete this subscription record?")) return;

    setSubscriptions((prev) => prev.filter((item) => item.id !== id));
    setMenuId(null);
  };

  const exportCSV = () => {
    const rows =
      activeTab === "subscriptions"
        ? filteredSubscriptions.map((item) => [
            item.id,
            item.shop,
            item.owner,
            item.plan,
            item.amount,
            item.billingCycle,
            item.startDate,
            item.expiryDate,
            item.membership.statusLabel,
            item.membership.daysLeft ?? "",
            item.paymentStatus,
          ])
        : filteredPlans.map((item) => [
            item.id,
            item.name,
            item.price,
            item.billingCycle,
            item.businesses,
            item.branches,
            item.status,
          ]);

    const headers =
      activeTab === "subscriptions"
        ? [
            "ID",
            "Shop",
            "Owner",
            "Plan",
            "Amount",
            "Billing Cycle",
            "Start Date",
            "Expiry Date",
            "Status",
            "Days Left",
            "Payment Status",
          ]
        : [
            "ID",
            "Plan",
            "Price",
            "Billing Cycle",
            "Businesses",
            "Branches",
            "Status",
          ];

    const csv = [headers, ...rows]
      .map((row) =>
        row
          .map((value) => `"${String(value ?? "").replace(/"/g, '""')}"`)
          .join(",")
      )
      .join("\n");

    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");

    link.href = url;
    link.download =
      activeTab === "subscriptions"
        ? "subscriptions.csv"
        : "subscription-plans.csv";

    link.click();
    URL.revokeObjectURL(url);
  };

  const showDetails = (item, type) => {
    setSelectedItem({ ...item, type });
    setModal("details");
    setMenuId(null);
  };

  const resetFilters = () => {
    setSearch("");
    setStatusFilter("All");
    setPlanFilter("All");
  };

  return (
    <div className="min-w-0 space-y-6 text-slate-800">
      {/* Header */}
      <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-center">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-800">
            Subscriptions & Plans
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            Manage platform plans, shop subscriptions and renewals.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={exportCSV}
            className="inline-flex items-center justify-center gap-2 rounded-lg border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 transition hover:bg-slate-50"
          >
            <Download size={16} />
            Export CSV
          </button>

          {activeTab === "plans" ? (
            <button
              onClick={openAddPlan}
              className="inline-flex items-center justify-center gap-2 rounded-lg bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-blue-700"
            >
              <Plus size={17} />
              Create Plan
            </button>
          ) : (
            <button
              onClick={openAddSubscription}
              className="inline-flex items-center justify-center gap-2 rounded-lg bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-blue-700"
            >
              <Plus size={17} />
              Add Subscription
            </button>
          )}
        </div>
      </div>

      {/* Statistics */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {[
          {
            label: "Total Subscriptions",
            value: subscriptions.length,
            icon: CreditCard,
            color: "bg-blue-50 text-blue-600",
          },
          {
            label: "Active Subscriptions",
            value: stats.active,
            icon: CheckCircle,
            color: "bg-green-50 text-green-600",
          },
          {
            label: "Expired Subscriptions",
            value: stats.expired,
            icon: AlertTriangle,
            color: "bg-red-50 text-red-600",
          },
          {
            label: "Active Paid Value",
            value: formatCurrency(stats.revenue),
            icon: IndianRupee,
            color: "bg-indigo-50 text-indigo-600",
          },
        ].map((stat) => {
          const Icon = stat.icon;
          return (
            <div
              key={stat.label}
              className="flex items-center gap-4 rounded-xl border border-slate-200 bg-white p-5 shadow-sm"
            >
              <div
                className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-xl ${stat.color}`}
              >
                <Icon size={21} />
              </div>
              <div className="min-w-0">
                <p className="text-xs font-medium text-slate-500">
                  {stat.label}
                </p>
                <h2 className="mt-1 truncate text-xl font-bold text-slate-800">
                  {stat.value}
                </h2>
              </div>
            </div>
          );
        })}
      </div>

      {/* Tabs */}
      <div className="flex gap-1 overflow-x-auto border-b border-slate-200">
        <button
          onClick={() => {
            setActiveTab("subscriptions");
            resetFilters();
            setMenuId(null);
          }}
          className={`inline-flex shrink-0 items-center gap-2 border-b-2 px-4 py-3 text-sm font-semibold transition ${
            activeTab === "subscriptions"
              ? "border-blue-600 text-blue-600"
              : "border-transparent text-slate-500 hover:text-slate-800"
          }`}
        >
          <CreditCard size={16} />
          Shop Subscriptions
        </button>

        <button
          onClick={() => {
            setActiveTab("plans");
            resetFilters();
            setMenuId(null);
          }}
          className={`inline-flex shrink-0 items-center gap-2 border-b-2 px-4 py-3 text-sm font-semibold transition ${
            activeTab === "plans"
              ? "border-blue-600 text-blue-600"
              : "border-transparent text-slate-500 hover:text-slate-800"
          }`}
        >
          <Crown size={16} />
          Subscription Plans
        </button>
      </div>

      {/* Main panel */}
      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
        <div className="flex flex-col gap-4 border-b border-slate-200 p-5 xl:flex-row xl:items-center xl:justify-between">
          <div>
            <h3 className="text-base font-bold text-slate-800">
              {activeTab === "subscriptions"
                ? "Shop Subscription Records"
                : "Available Subscription Plans"}
            </h3>
            <p className="mt-1 text-xs text-slate-500">
              {activeTab === "subscriptions"
                ? "View and manage shop subscription details."
                : "Configure pricing and features for your platform plans."}
            </p>
          </div>

          <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap sm:items-end">
            <div className="relative min-w-0 sm:w-64">
              <Search
                size={16}
                className="absolute top-1/2 left-3 -translate-y-1/2 text-slate-400"
              />
              <input
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder={
                  activeTab === "subscriptions"
                    ? "Search shop, owner or ID..."
                    : "Search plans..."
                }
                className={`${inputClass} pl-9`}
              />
            </div>

            {activeTab === "subscriptions" && (
              <>
                <label className="flex min-w-0 flex-col gap-1 sm:w-52">
                  <span className="flex items-center gap-1.5 text-xs font-semibold text-slate-600">
                    <CalendarClock size={14} className="text-blue-600" />
                    Membership Status
                  </span>

                  <select
                    value={statusFilter}
                    onChange={(event) => setStatusFilter(event.target.value)}
                    className={inputClass}
                  >
                    {membershipFilters.map((option) => (
                      <option key={option.value} value={option.value}>
                        {option.label} ({membershipCounts[option.value]})
                      </option>
                    ))}
                  </select>
                </label>

                <select
                  value={planFilter}
                  onChange={(event) => setPlanFilter(event.target.value)}
                  className={`${inputClass} sm:w-36`}
                >
                  <option value="All">All Plans</option>
                  {plans.map((plan) => (
                    <option key={plan.id} value={plan.name}>
                      {plan.name}
                    </option>
                  ))}
                </select>
              </>
            )}
          </div>
        </div>

        {/* Subscription table */}
        {activeTab === "subscriptions" ? (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[1050px] text-left text-sm">
              <thead className="bg-slate-50 text-[11px] font-bold tracking-wide text-slate-500">
                <tr>
                  {[
                    "SUBSCRIPTION",
                    "SHOP / OWNER",
                    "PLAN",
                    "AMOUNT",
                    "START DATE",
                    "EXPIRY DATE",
                    "STATUS",
                    "PAYMENT",
                    "ACTIONS",
                  ].map((heading) => (
                    <th key={heading} className="px-4 py-3.5">
                      {heading}
                    </th>
                  ))}
                </tr>
              </thead>

              <tbody className="divide-y divide-slate-100">
                {filteredSubscriptions.map((item) => (
                  <tr key={item.id} className="transition hover:bg-slate-50/70">
                    <td className="px-4 py-4">
                      <strong className="font-semibold text-blue-600">
                        {item.id}
                      </strong>
                    </td>

                    <td className="px-4 py-4">
                      <div className="flex items-center gap-3">
                        <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-blue-50 text-blue-600">
                          <Store size={17} />
                        </div>
                        <div>
                          <p className="font-semibold text-slate-700">
                            {item.shop}
                          </p>
                          <p className="mt-0.5 text-xs text-slate-500">
                            {item.owner}
                          </p>
                        </div>
                      </div>
                    </td>

                    <td className="px-4 py-4">
                      <span
                        className={`inline-flex rounded-md px-2.5 py-1 text-xs font-semibold ${
                          item.plan === "Pro"
                            ? "bg-violet-50 text-violet-700"
                            : item.plan === "Plus"
                              ? "bg-blue-50 text-blue-700"
                              : item.plan === "Business"
                                ? "bg-indigo-50 text-indigo-700"
                                : "bg-slate-100 text-slate-600"
                        }`}
                      >
                        {item.plan}
                      </span>
                    </td>

                    <td className="px-4 py-4">
                      <p className="font-semibold text-slate-700">
                        {formatCurrency(item.amount)}
                      </p>
                      <p className="mt-0.5 text-xs text-slate-400">
                        / {item.billingCycle}
                      </p>
                    </td>

                    <td className="whitespace-nowrap px-4 py-4 text-slate-600">
                      {formatDate(item.startDate)}
                    </td>

                    <td className="whitespace-nowrap px-4 py-4 text-slate-600">
                      <p>{formatDate(item.expiryDate)}</p>
                      <p
                        className={`mt-0.5 text-xs font-medium ${item.membership.hintClass}`}
                      >
                        {item.membership.hint}
                      </p>
                    </td>

                    <td className="px-4 py-4">
                      <StatusBadge status={item.membership.statusLabel} />
                    </td>

                    <td className="px-4 py-4">
                      <StatusBadge status={item.paymentStatus} />
                    </td>

                    <td className="px-4 py-4">
                      <div className="flex items-center gap-1">
                        <button
                          title="View details"
                          onClick={() => showDetails(item, "subscription")}
                          className="rounded-lg p-2 text-slate-500 transition hover:bg-blue-50 hover:text-blue-600"
                        >
                          <Eye size={16} />
                        </button>

                        <div className="relative">
                          <button
                            title="More actions"
                            onClick={() =>
                              setMenuId(menuId === item.id ? null : item.id)
                            }
                            className="rounded-lg p-2 text-slate-500 transition hover:bg-slate-100 hover:text-slate-800"
                          >
                            <MoreVertical size={16} />
                          </button>

                          {menuId === item.id && (
                            <div className="absolute top-full right-0 z-30 mt-1 w-48 overflow-hidden rounded-lg border border-slate-200 bg-white py-1 shadow-xl">
                              <button
                                onClick={() => openEditSubscription(item)}
                                className="flex w-full items-center gap-2 px-3 py-2.5 text-left text-xs font-medium text-slate-600 hover:bg-slate-50"
                              >
                                <Pencil size={14} />
                                Edit subscription
                              </button>

                              <button
                                onClick={() =>
                                  toggleSubscriptionStatus(item.id)
                                }
                                className="flex w-full items-center gap-2 px-3 py-2.5 text-left text-xs font-medium text-slate-600 hover:bg-slate-50"
                              >
                                <Power size={14} />
                                {item.status === "Active" ? "Suspend" : "Activate"}
                              </button>

                              <button
                                onClick={() => deleteSubscription(item.id)}
                                className="flex w-full items-center gap-2 px-3 py-2.5 text-left text-xs font-medium text-red-600 hover:bg-red-50"
                              >
                                <Trash2 size={14} />
                                Delete
                              </button>
                            </div>
                          )}
                        </div>
                      </div>
                    </td>
                  </tr>
                ))}

                {filteredSubscriptions.length === 0 && (
                  <tr>
                    <td colSpan="9" className="px-4 py-12 text-center">
                      <CreditCard
                        size={30}
                        className="mx-auto mb-2 text-slate-300"
                      />
                      <p className="text-sm font-medium text-slate-500">
                        No subscriptions found.
                      </p>
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        ) : (
          /* Plans grid */
          <div className="grid grid-cols-1 gap-5 p-5 md:grid-cols-2 xl:grid-cols-3">
            {filteredPlans.map((plan) => (
              <div
                key={plan.id}
                className="relative flex flex-col rounded-xl border border-slate-200 bg-white p-5 transition hover:border-blue-200 hover:shadow-md"
              >
                <div className="flex items-center justify-between">
                  <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-blue-50 text-blue-600">
                    <Crown size={21} />
                  </div>

                  <div className="relative">
                    <button
                      onClick={() =>
                        setMenuId(menuId === plan.id ? null : plan.id)
                      }
                      className="rounded-lg p-2 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
                    >
                      <MoreVertical size={18} />
                    </button>

                    {menuId === plan.id && (
                      <div className="absolute top-full right-0 z-30 mt-1 w-40 overflow-hidden rounded-lg border border-slate-200 bg-white py-1 shadow-xl">
                        <button
                          onClick={() => openEditPlan(plan)}
                          className="flex w-full items-center gap-2 px-3 py-2.5 text-left text-xs font-medium text-slate-600 hover:bg-slate-50"
                        >
                          <Pencil size={14} />
                          Edit plan
                        </button>

                        <button
                          onClick={() => togglePlanStatus(plan.id)}
                          className="flex w-full items-center gap-2 px-3 py-2.5 text-left text-xs font-medium text-slate-600 hover:bg-slate-50"
                        >
                          <Power size={14} />
                          {plan.status === "Active" ? "Deactivate" : "Activate"}
                        </button>

                        <button
                          onClick={() => deletePlan(plan.id)}
                          className="flex w-full items-center gap-2 px-3 py-2.5 text-left text-xs font-medium text-red-600 hover:bg-red-50"
                        >
                          <Trash2 size={14} />
                          Delete plan
                        </button>
                      </div>
                    )}
                  </div>
                </div>

                <div className="mt-4 flex items-center justify-between gap-2">
                  <h3 className="text-lg font-bold text-slate-800">
                    {plan.name}
                  </h3>
                  <StatusBadge status={plan.status} />
                </div>

                <div className="mt-3 text-2xl font-bold text-slate-800">
                  {plan.price === 0 ? "Custom" : formatCurrency(plan.price)}
                  {plan.price > 0 && (
                    <span className="ml-1 text-xs font-medium text-slate-400">
                      / {plan.billingCycle.toLowerCase()}
                    </span>
                  )}
                </div>

                <div className="mt-3 flex items-center gap-2 text-xs text-slate-500">
                  <Store size={15} className="text-blue-500" />
                  {plan.shops} shops currently assigned
                </div>

                <div className="mt-5 grid grid-cols-2 gap-3 rounded-lg bg-slate-50 p-3">
                  <div>
                    <p className="text-xs text-slate-500">Businesses</p>
                    <p className="mt-1 text-base font-bold text-slate-800">
                      {plan.businesses === 0 ? "Custom" : plan.businesses}
                    </p>
                  </div>
                  <div>
                    <p className="text-xs text-slate-500">Branches</p>
                    <p className="mt-1 text-base font-bold text-slate-800">
                      {plan.branches === 0 ? "Custom" : plan.branches}
                    </p>
                  </div>
                </div>

                <div className="mt-5 flex-1">
                  <h4 className="mb-3 text-xs font-bold tracking-wide text-slate-700 uppercase">
                    Included Features
                  </h4>

                  <div className="space-y-2.5">
                    {plan.features.map((feature, index) => (
                      <div
                        key={index}
                        className="flex items-start gap-2 text-sm text-slate-600"
                      >
                        <CheckCircle
                          size={15}
                          className="mt-0.5 shrink-0 text-green-500"
                        />
                        {feature}
                      </div>
                    ))}
                  </div>
                </div>

                <button
                  onClick={() => openEditPlan(plan)}
                  className="mt-6 flex w-full items-center justify-center gap-2 rounded-lg border border-blue-200 bg-blue-50 px-4 py-2.5 text-sm font-semibold text-blue-600 transition hover:bg-blue-100"
                >
                  <Pencil size={15} />
                  Edit Plan
                </button>
              </div>
            ))}

            {filteredPlans.length === 0 && (
              <div className="col-span-full py-12 text-center text-sm text-slate-500">
                No plans found.
              </div>
            )}
          </div>
        )}
      </div>

      {/* Create / Edit Plan Modal */}
      {modal === "plan" && (
        <Modal
          title={editingId ? "Edit Plan" : "Create Subscription Plan"}
          subtitle="Configure plan pricing, limits and features."
          onClose={() => setModal("")}
          wide
        >
          <form onSubmit={savePlan}>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <label className={labelClass}>
                Plan Name *
                <input
                  required
                  value={planForm.name}
                  onChange={(event) =>
                    updatePlanField("name", event.target.value)
                  }
                  placeholder="Enter plan name"
                  className={inputClass}
                />
              </label>

              <label className={labelClass}>
                Price (₹)
                <input
                  type="number"
                  min="0"
                  value={planForm.price}
                  onChange={(event) =>
                    updatePlanField("price", event.target.value)
                  }
                  placeholder="Enter price"
                  className={inputClass}
                />
              </label>

              <label className={labelClass}>
                Billing Cycle
                <select
                  value={planForm.billingCycle}
                  onChange={(event) =>
                    updatePlanField("billingCycle", event.target.value)
                  }
                  className={inputClass}
                >
                  <option>Monthly</option>
                  <option>Quarterly</option>
                  <option>Yearly</option>
                  <option>Custom</option>
                </select>
              </label>

              <label className={labelClass}>
                Number of Businesses
                <input
                  type="number"
                  min="0"
                  value={planForm.businesses}
                  onChange={(event) =>
                    updatePlanField("businesses", event.target.value)
                  }
                  className={inputClass}
                />
              </label>

              <label className={labelClass}>
                Branch Limit
                <input
                  type="number"
                  min="0"
                  value={planForm.branches}
                  onChange={(event) =>
                    updatePlanField("branches", event.target.value)
                  }
                  className={inputClass}
                />
              </label>

              <label className={labelClass}>
                Plan Status
                <select
                  value={planForm.status}
                  onChange={(event) =>
                    updatePlanField("status", event.target.value)
                  }
                  className={inputClass}
                >
                  <option>Active</option>
                  <option>Inactive</option>
                </select>
              </label>

              <label className={`${labelClass} sm:col-span-2`}>
                Features
                <textarea
                  rows="4"
                  value={planForm.features}
                  onChange={(event) =>
                    updatePlanField("features", event.target.value)
                  }
                  placeholder="Separate features with commas"
                  className={inputClass}
                />
                <span className="text-xs font-normal text-slate-400">
                  Enter each feature separated by a comma.
                </span>
              </label>
            </div>

            <div className="mt-6 flex justify-end gap-2 border-t border-slate-100 pt-4">
              <button
                type="button"
                onClick={() => setModal("")}
                className="rounded-lg border border-slate-200 px-4 py-2.5 text-sm font-semibold text-slate-600 hover:bg-slate-50"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="rounded-lg bg-blue-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-blue-700"
              >
                {editingId ? "Save Changes" : "Create Plan"}
              </button>
            </div>
          </form>
        </Modal>
      )}

      {/* Add / Edit Subscription Modal */}
      {modal === "subscription" && (
        <Modal
          title={editingId ? "Edit Subscription" : "Add Shop Subscription"}
          subtitle="Enter the shop subscription information."
          onClose={() => setModal("")}
          wide
        >
          <form onSubmit={saveSubscription}>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <label className={labelClass}>
                Shop Name *
                <input
                  required
                  value={subscriptionForm.shop}
                  onChange={(event) =>
                    updateSubscriptionField("shop", event.target.value)
                  }
                  placeholder="Enter shop name"
                  className={inputClass}
                />
              </label>

              <label className={labelClass}>
                Owner Name *
                <input
                  required
                  value={subscriptionForm.owner}
                  onChange={(event) =>
                    updateSubscriptionField("owner", event.target.value)
                  }
                  placeholder="Enter owner name"
                  className={inputClass}
                />
              </label>

              <label className={labelClass}>
                Subscription Plan
                <select
                  value={subscriptionForm.plan}
                  onChange={(event) => {
                    const selectedPlan = plans.find(
                      (plan) => plan.name === event.target.value
                    );

                    setSubscriptionForm((prev) => ({
                      ...prev,
                      plan: event.target.value,
                      amount: String(selectedPlan?.price ?? 0),
                      billingCycle: selectedPlan?.billingCycle ?? "Monthly",
                    }));
                  }}
                  className={inputClass}
                >
                  {plans
                    .filter((plan) => plan.status === "Active")
                    .map((plan) => (
                      <option key={plan.id} value={plan.name}>
                        {plan.name}
                      </option>
                    ))}
                </select>
              </label>

              <label className={labelClass}>
                Amount (₹)
                <input
                  type="number"
                  min="0"
                  value={subscriptionForm.amount}
                  onChange={(event) =>
                    updateSubscriptionField("amount", event.target.value)
                  }
                  className={inputClass}
                />
              </label>

              <label className={labelClass}>
                Billing Cycle
                <select
                  value={subscriptionForm.billingCycle}
                  onChange={(event) =>
                    updateSubscriptionField("billingCycle", event.target.value)
                  }
                  className={inputClass}
                >
                  <option>Monthly</option>
                  <option>Quarterly</option>
                  <option>Yearly</option>
                  <option>Custom</option>
                </select>
              </label>

              <label className={labelClass}>
                Start Date
                <input
                  type="date"
                  value={subscriptionForm.startDate}
                  onChange={(event) =>
                    updateSubscriptionField("startDate", event.target.value)
                  }
                  className={inputClass}
                />
              </label>

              <label className={labelClass}>
                Expiry Date
                <input
                  type="date"
                  value={subscriptionForm.expiryDate}
                  onChange={(event) =>
                    updateSubscriptionField("expiryDate", event.target.value)
                  }
                  className={inputClass}
                />
              </label>

              <label className={labelClass}>
                Subscription Status
                <select
                  value={subscriptionForm.status}
                  onChange={(event) =>
                    updateSubscriptionField("status", event.target.value)
                  }
                  className={inputClass}
                >
                  <option>Active</option>
                  <option>Expired</option>
                  <option>Suspended</option>
                </select>
              </label>

              <label className={labelClass}>
                Payment Status
                <select
                  value={subscriptionForm.paymentStatus}
                  onChange={(event) =>
                    updateSubscriptionField("paymentStatus", event.target.value)
                  }
                  className={inputClass}
                >
                  <option>Paid</option>
                  <option>Pending</option>
                  <option>Failed</option>
                </select>
              </label>
            </div>

            <div className="mt-6 flex justify-end gap-2 border-t border-slate-100 pt-4">
              <button
                type="button"
                onClick={() => setModal("")}
                className="rounded-lg border border-slate-200 px-4 py-2.5 text-sm font-semibold text-slate-600 hover:bg-slate-50"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="rounded-lg bg-blue-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-blue-700"
              >
                {editingId ? "Save Changes" : "Add Subscription"}
              </button>
            </div>
          </form>
        </Modal>
      )}

      {/* Details Modal */}
      {modal === "details" && selectedItem && (
        <Modal
          title="Subscription Details"
          subtitle={selectedItem.id}
          onClose={() => setModal("")}
        >
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            {selectedItem.type === "subscription" ? (
              <>
                {[
                  ["Shop Name", selectedItem.shop],
                  ["Owner", selectedItem.owner],
                  ["Plan", selectedItem.plan],
                  ["Amount", formatCurrency(selectedItem.amount)],
                  ["Billing Cycle", selectedItem.billingCycle],
                  ["Start Date", formatDate(selectedItem.startDate)],
                  ["Expiry Date", formatDate(selectedItem.expiryDate)],
                  [
                    "Subscription Status",
                    selectedItem.membership?.statusLabel || selectedItem.status,
                  ],
                  ["Membership", selectedItem.membership?.hint || "—"],
                  ["Payment Status", selectedItem.paymentStatus],
                ].map(([label, value]) => (
                  <div
                    key={label}
                    className="rounded-lg border border-slate-200 bg-slate-50 p-3"
                  >
                    <p className="text-xs font-medium text-slate-500">{label}</p>
                    <p className="mt-1 text-sm font-semibold text-slate-800">
                      {value}
                    </p>
                  </div>
                ))}
              </>
            ) : (
              <>
                {[
                  ["Plan Name", selectedItem.name],
                  ["Price", formatCurrency(selectedItem.price)],
                  ["Billing Cycle", selectedItem.billingCycle],
                  ["Businesses", selectedItem.businesses],
                  ["Branches", selectedItem.branches],
                  ["Assigned Shops", selectedItem.shops],
                  ["Status", selectedItem.status],
                ].map(([label, value]) => (
                  <div
                    key={label}
                    className="rounded-lg border border-slate-200 bg-slate-50 p-3"
                  >
                    <p className="text-xs font-medium text-slate-500">{label}</p>
                    <p className="mt-1 text-sm font-semibold text-slate-800">
                      {value}
                    </p>
                  </div>
                ))}
              </>
            )}
          </div>

          <div className="mt-6 flex justify-end border-t border-slate-100 pt-4">
            <button
              onClick={() => setModal("")}
              className="rounded-lg border border-slate-200 px-5 py-2.5 text-sm font-semibold text-slate-600 hover:bg-slate-50"
            >
              Close
            </button>
          </div>
        </Modal>
      )}
    </div>
  );
}