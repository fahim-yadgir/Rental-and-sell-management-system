import { useMemo, useState } from "react";
import {
  Bell,
  Check,
  CheckCheck,
  Trash2,
  AlertTriangle,
  Package,
  CalendarDays,
  IndianRupee,
  AlertCircle,
  Filter,
} from "lucide-react";

import { btnPrimary, btnSecondary, formInput } from "../../components/ui/classes";
import Modal from "../../components/ui/Modal";
import {
  EmptyState,
  PageHeader,
  PanelHeading,
  SearchBox,
  StatusBadge,
  SummaryCard,
  SummaryGrid,
  Toast,
  footerClass,
  pageStack,
  panelClass,
  selectClass,
  summaryTones,
  toolbarClass,
} from "../../components/ui/common";

const initialAlerts = [
  {
    id: 1,
    title: "Rental Return Due Soon",
    message: "Rahul Sharma's rental order RNT-001 is due for return.",
    category: "Rental",
    priority: "Medium",
    date: "2026-12-20",
    time: "09:30 AM",
    read: false,
    reference: "RNT-001",
  },
  {
    id: 2,
    title: "Overdue Rental",
    message: "Vikram Patel has not returned the rented equipment.",
    category: "Rental",
    priority: "High",
    date: "2026-12-19",
    time: "10:15 AM",
    read: false,
    reference: "RNT-002",
  },
  {
    id: 3,
    title: "Low Stock Alert",
    message: "Wireless Keyboard stock is below the minimum quantity.",
    category: "Inventory",
    priority: "High",
    date: "2026-12-19",
    time: "11:00 AM",
    read: false,
    reference: "PRD-001",
  },
  {
    id: 4,
    title: "Payment Pending",
    message: "Customer Neha Gupta has an outstanding payment.",
    category: "Payment",
    priority: "Medium",
    date: "2026-12-18",
    time: "02:20 PM",
    read: true,
    reference: "INV-003",
  },
  {
    id: 5,
    title: "Product Expiry Reminder",
    message: "A product batch is approaching its configured expiry date.",
    category: "Expiry",
    priority: "Medium",
    date: "2026-12-18",
    time: "04:10 PM",
    read: false,
    reference: "PRD-005",
  },
  {
    id: 6,
    title: "Rental Return Reminder",
    message: "Amit Kumar's rental order is due for return tomorrow.",
    category: "Rental",
    priority: "Low",
    date: "2026-12-17",
    time: "09:00 AM",
    read: true,
    reference: "RNT-005",
  },
  {
    id: 7,
    title: "Supplier Payment Pending",
    message: "Payment to ABC Traders is still pending.",
    category: "Payment",
    priority: "High",
    date: "2026-12-16",
    time: "12:30 PM",
    read: false,
    reference: "PUR-002",
  },
];

const categoryOptions = [
  "Rental",
  "Inventory",
  "Payment",
  "Expiry",
];

const getCategoryIcon = (category) => {
  switch (category) {
    case "Rental":
      return CalendarDays;
    case "Inventory":
      return Package;
    case "Payment":
      return IndianRupee;
    case "Expiry":
      return AlertTriangle;
    default:
      return Bell;
  }
};

export default function Alerts() {
  const [alerts, setAlerts] = useState(initialAlerts);
  const [search, setSearch] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("all");
  const [statusFilter, setStatusFilter] = useState("all");

  const [selectedAlert, setSelectedAlert] = useState(null);
  const [toast, setToast] = useState("");

  const notify = (message) => {
    setToast(message);
    setTimeout(() => setToast(""), 2500);
  };

  const unreadCount = alerts.filter((alert) => !alert.read).length;

  const highPriorityCount = alerts.filter(
    (alert) => alert.priority === "High" && !alert.read
  ).length;

  const rentalCount = alerts.filter(
    (alert) => alert.category === "Rental"
  ).length;

  const filteredAlerts = useMemo(() => {
    return alerts.filter((alert) => {
      const query = search.toLowerCase();

      const matchesSearch =
        alert.title.toLowerCase().includes(query) ||
        alert.message.toLowerCase().includes(query) ||
        alert.reference.toLowerCase().includes(query);

      const matchesCategory =
        categoryFilter === "all" ||
        alert.category === categoryFilter;

      const matchesStatus =
        statusFilter === "all" ||
        (statusFilter === "unread" && !alert.read) ||
        (statusFilter === "read" && alert.read);

      return matchesSearch && matchesCategory && matchesStatus;
    });
  }, [alerts, search, categoryFilter, statusFilter]);

  const markAsRead = (id) => {
    setAlerts((previous) =>
      previous.map((alert) =>
        alert.id === id ? { ...alert, read: true } : alert
      )
    );

    setSelectedAlert((previous) =>
      previous?.id === id ? { ...previous, read: true } : previous
    );
  };

  const markAllAsRead = () => {
    setAlerts((previous) =>
      previous.map((alert) => ({ ...alert, read: true }))
    );

    notify("All alerts marked as read.");
  };

  const deleteAlert = (id) => {
    setAlerts((previous) =>
      previous.filter((alert) => alert.id !== id)
    );

    setSelectedAlert(null);
    notify("Alert deleted successfully.");
  };

  const deleteAllRead = () => {
    const readCount = alerts.filter((alert) => alert.read).length;

    if (readCount === 0) {
      notify("There are no read alerts to clear.");
      return;
    }

    const confirmed = window.confirm(
      `Delete ${readCount} read notifications?`
    );

    if (!confirmed) return;

    setAlerts((previous) =>
      previous.filter((alert) => !alert.read)
    );

    notify("Read notifications cleared.");
  };

  const openAlert = (alert) => {
    setSelectedAlert(alert);

    if (!alert.read) {
      markAsRead(alert.id);
    }
  };

  const categoryTone = {
    Rental: "blue",
    Inventory: "amber",
    Payment: "green",
    Expiry: "red",
  };

  const priorityTone = {
    High: "red",
    Medium: "amber",
    Low: "blue",
  };

  const smallAction =
    "flex size-8 cursor-pointer items-center justify-center rounded-md border-0 bg-transparent text-slate-500 transition duration-200";

  return (
    <div className={pageStack}>
      <Toast message={toast} />

      {/* HEADER */}

      <PageHeader
        title="Alerts & Notifications"
        subtitle="Stay updated with important business activities."
      >
        <button className={btnSecondary} onClick={deleteAllRead}>
          <Trash2 size={16} />
          Clear Read
        </button>

        <button
          className={`${btnPrimary} disabled:cursor-not-allowed disabled:opacity-50`}
          onClick={markAllAsRead}
          disabled={unreadCount === 0}
        >
          <CheckCheck size={16} />
          Mark All Read
        </button>
      </PageHeader>

      {/* SUMMARY CARDS */}

      <SummaryGrid>
        <SummaryCard
          icon={Bell}
          tone="blue"
          label="Total Notifications"
          value={alerts.length}
        />
        <SummaryCard
          icon={AlertCircle}
          tone="amber"
          label="Unread Notifications"
          value={unreadCount}
        />
        <SummaryCard
          icon={AlertTriangle}
          tone="red"
          label="High Priority"
          value={highPriorityCount}
        />
        <SummaryCard
          icon={CalendarDays}
          tone="green"
          label="Rental Alerts"
          value={rentalCount}
        />
      </SummaryGrid>

      {/* NOTIFICATIONS */}

      <section className={panelClass}>
        <PanelHeading
          title="All Notifications"
          subtitle="Review your recent business alerts."
          badge={`${filteredAlerts.length} Alerts`}
        />

        <div className={toolbarClass}>
          <SearchBox
            value={search}
            onChange={setSearch}
            placeholder="Search notifications..."
          />

          <div className="flex flex-col gap-2.5 min-[701px]:flex-row">
            <div className="relative">
              <Filter
                size={15}
                className="pointer-events-none absolute top-1/2 left-[11px] -translate-y-1/2 text-slate-400"
              />

              <select
                value={categoryFilter}
                onChange={(event) => setCategoryFilter(event.target.value)}
                className={`${formInput} pl-[34px] min-[701px]:w-[200px]`}
              >
                <option value="all">All Categories</option>

                {categoryOptions.map((category) => (
                  <option key={category} value={category}>
                    {category}
                  </option>
                ))}
              </select>
            </div>

            <select
              value={statusFilter}
              onChange={(event) => setStatusFilter(event.target.value)}
              className={selectClass}
            >
              <option value="all">All Notifications</option>
              <option value="unread">Unread Only</option>
              <option value="read">Read Only</option>
            </select>
          </div>
        </div>

        {/* LIST */}

        <div>
          {filteredAlerts.map((alert) => {
            const CategoryIcon = getCategoryIcon(alert.category);

            return (
              <div
                key={alert.id}
                className={`flex items-start gap-3 border-b border-slate-100 px-[17px] py-4 last:border-b-0 min-[701px]:gap-4 min-[701px]:px-5 ${
                  alert.read ? "bg-white" : "bg-blue-50/50"
                }`}
              >
                <div
                  className={`flex size-[42px] shrink-0 items-center justify-center rounded-[9px] ${
                    summaryTones[categoryTone[alert.category] || "slate"]
                  }`}
                >
                  <CategoryIcon size={19} />
                </div>

                <div
                  className="min-w-0 flex-1 cursor-pointer"
                  onClick={() => openAlert(alert)}
                  role="button"
                  tabIndex={0}
                  onKeyDown={(event) => {
                    if (event.key === "Enter" || event.key === " ") {
                      openAlert(alert);
                    }
                  }}
                >
                  <div className="flex items-center gap-2">
                    <h3
                      className={`text-[13px] text-slate-800 ${
                        alert.read ? "font-medium" : "font-bold"
                      }`}
                    >
                      {alert.title}
                    </h3>

                    {!alert.read && (
                      <span className="size-2 shrink-0 rounded-full bg-blue-600" />
                    )}
                  </div>

                  <p className="mt-1 text-xs text-slate-500">
                    {alert.message}
                  </p>

                  <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1.5 text-[11px] text-slate-400">
                    <span>{alert.date}</span>
                    <span>{alert.time}</span>
                    <span>{alert.reference}</span>

                    <StatusBadge tone={priorityTone[alert.priority] || "slate"}>
                      {alert.priority} Priority
                    </StatusBadge>
                  </div>
                </div>

                <div className="flex shrink-0 items-center gap-1">
                  {!alert.read && (
                    <button
                      title="Mark as read"
                      className={`${smallAction} hover:bg-green-50 hover:text-green-600`}
                      onClick={() => markAsRead(alert.id)}
                    >
                      <Check size={16} />
                    </button>
                  )}

                  <button
                    title="Delete alert"
                    className={`${smallAction} hover:bg-red-50 hover:text-red-600`}
                    onClick={() => deleteAlert(alert.id)}
                  >
                    <Trash2 size={15} />
                  </button>
                </div>
              </div>
            );
          })}

          {filteredAlerts.length === 0 && (
            <EmptyState
              icon={Bell}
              title="No notifications found"
              text="There are no alerts matching your filters."
            />
          )}
        </div>

        <div className={footerClass}>
          Showing {filteredAlerts.length} of {alerts.length} notifications
        </div>
      </section>

      {/* DETAILS MODAL */}

      {selectedAlert && (
        <Modal
          title="Notification Details"
          subtitle={`Reference: ${selectedAlert.reference}`}
          onClose={() => setSelectedAlert(null)}
        >
          <div className="mb-4 flex items-start gap-3 rounded-lg border border-slate-200 bg-slate-50 p-4">
            <AlertCircle size={22} className="mt-0.5 shrink-0 text-blue-600" />

            <div className="flex flex-col items-start gap-2">
              <h3 className="text-sm font-bold text-slate-800">
                {selectedAlert.title}
              </h3>

              <StatusBadge tone={priorityTone[selectedAlert.priority] || "slate"}>
                {selectedAlert.priority} Priority
              </StatusBadge>
            </div>
          </div>

          <p className="mb-4 text-[13px] leading-relaxed text-slate-600">
            {selectedAlert.message}
          </p>

          <div className="border-t border-slate-200">
            {[
              ["Category", selectedAlert.category],
              ["Reference", selectedAlert.reference],
              ["Date", selectedAlert.date],
              ["Time", selectedAlert.time],
              ["Status", selectedAlert.read ? "Read" : "Unread"],
            ].map(([label, value]) => (
              <div
                key={label}
                className="flex items-start justify-between gap-5 border-b border-slate-200 py-[13px]"
              >
                <span className="text-[11px] text-slate-500">{label}</span>
                <strong className="text-[13px] font-semibold text-slate-800">
                  {value}
                </strong>
              </div>
            ))}
          </div>

          <div className="mt-5 flex flex-col-reverse gap-2.5 min-[481px]:flex-row min-[481px]:justify-end">
            <button
              className={`${btnSecondary} w-full min-[481px]:w-auto`}
              onClick={() => setSelectedAlert(null)}
            >
              Close
            </button>

            {!selectedAlert.read && (
              <button
                className={`${btnPrimary} w-full min-[481px]:w-auto`}
                onClick={() => markAsRead(selectedAlert.id)}
              >
                <Check size={15} />
                Mark as Read
              </button>
            )}
          </div>
        </Modal>
      )}
    </div>
  );
}