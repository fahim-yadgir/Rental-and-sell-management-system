import { useMemo, useState } from "react";
import {
  Activity,
  Download,
  Eye,
  Filter,
  CheckCircle,
  AlertTriangle,
  XCircle,
} from "lucide-react";

import { btnPrimary, btnSecondary } from "../../components/ui/classes";
import Modal from "../../components/ui/Modal";
import {
  PageHeader,
  SummaryGrid,
  SummaryCard,
  PanelHeading,
  SearchBox,
  TableWrap,
  StatusBadge,
  pageStack,
  panelClass,
  toolbarClass,
  selectClass,
  rowClass,
  tdClass,
  iconButtonHover,
} from "../../components/ui/common";

const initialActivities = [
  {
    id: "ACT-1001",
    user: "Rahul Sharma",
    email: "rahul@example.com",
    role: "Owner",
    shop: "Sharma Electronics",
    module: "Products",
    action: "Created a new product",
    description: "Added Samsung Galaxy S25 to product inventory.",
    status: "Success",
    date: "2026-12-20",
    time: "10:30 AM",
    ip: "192.168.1.10",
  },
  {
    id: "ACT-1002",
    user: "Amit Patil",
    email: "amit@example.com",
    role: "Staff",
    shop: "Patil Rentals",
    module: "Rentals",
    action: "Created rental",
    description: "Created a new equipment rental record.",
    status: "Success",
    date: "2026-12-20",
    time: "11:15 AM",
    ip: "192.168.1.15",
  },
  {
    id: "ACT-1003",
    user: "Sneha Joshi",
    email: "sneha@example.com",
    role: "Owner",
    shop: "Joshi Furniture",
    module: "Billing",
    action: "Payment failed",
    description: "Payment transaction could not be completed.",
    status: "Failed",
    date: "2026-12-19",
    time: "02:45 PM",
    ip: "192.168.1.20",
  },
  {
    id: "ACT-1004",
    user: "Admin User",
    email: "admin@example.com",
    role: "Super Admin",
    shop: "Platform",
    module: "Shops",
    action: "Shop suspended",
    description: "A shop account was temporarily suspended.",
    status: "Warning",
    date: "2026-12-19",
    time: "04:20 PM",
    ip: "192.168.1.25",
  },
  {
    id: "ACT-1005",
    user: "Vikram Desai",
    email: "vikram@example.com",
    role: "Owner",
    shop: "Desai Tools",
    module: "Authentication",
    action: "Login successful",
    description: "Owner logged into the platform.",
    status: "Success",
    date: "2026-12-18",
    time: "09:10 AM",
    ip: "192.168.1.30",
  },
  {
    id: "ACT-1006",
    user: "Priya More",
    email: "priya@example.com",
    role: "Staff",
    shop: "More Events",
    module: "Customers",
    action: "Updated customer",
    description: "Customer contact information was updated.",
    status: "Success",
    date: "2026-12-18",
    time: "01:30 PM",
    ip: "192.168.1.35",
  },
  {
    id: "ACT-1007",
    user: "Rohan Kulkarni",
    email: "rohan@example.com",
    role: "Owner",
    shop: "RK Electronics",
    module: "Authentication",
    action: "Login failed",
    description: "Invalid login credentials were entered.",
    status: "Failed",
    date: "2026-12-17",
    time: "08:40 PM",
    ip: "192.168.1.40",
  },
];

const statusOptions = ["Success", "Failed", "Warning"];
const roleOptions = ["Super Admin", "Owner", "Staff"];
const moduleOptions = [
  "Products",
  "Rentals",
  "Billing",
  "Shops",
  "Authentication",
  "Customers",
];

const tableHeadings = [
  "Activity ID",
  "User",
  "Shop",
  "Module",
  "Action",
  "Status",
  "Date & Time",
  "Details",
];

// Activity status -> StatusBadge tone + icon
const statusConfig = {
  Success: { tone: "green", icon: CheckCircle },
  Warning: { tone: "amber", icon: AlertTriangle },
  Failed: { tone: "red", icon: XCircle },
};

/* ---------- Small components ---------- */

function ActivityStatus({ status }) {
  const { tone, icon: Icon } = statusConfig[status] || {
    tone: "slate",
    icon: null,
  };

  return (
    <StatusBadge tone={tone}>
      {Icon && <Icon size={13} className="mr-[5px]" />}
      {status}
    </StatusBadge>
  );
}

function FilterSelect({ value, onChange, allLabel, options }) {
  return (
    <select
      value={value}
      onChange={(event) => onChange(event.target.value)}
      className={selectClass}
    >
      <option value="All">{allLabel}</option>
      {options.map((option) => (
        <option key={option} value={option}>
          {option}
        </option>
      ))}
    </select>
  );
}

/* ---------- Page ---------- */

export default function ActivityMonitoring() {
  const [activities] = useState(initialActivities);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("All");
  const [roleFilter, setRoleFilter] = useState("All");
  const [moduleFilter, setModuleFilter] = useState("All");
  const [selectedActivity, setSelectedActivity] = useState(null);

  const filteredActivities = useMemo(() => {
    const keyword = search.toLowerCase();

    return activities.filter((item) => {
      const matchesSearch =
        item.user.toLowerCase().includes(keyword) ||
        item.email.toLowerCase().includes(keyword) ||
        item.shop.toLowerCase().includes(keyword) ||
        item.action.toLowerCase().includes(keyword) ||
        item.id.toLowerCase().includes(keyword);

      const matchesStatus =
        statusFilter === "All" || item.status === statusFilter;

      const matchesRole = roleFilter === "All" || item.role === roleFilter;

      const matchesModule =
        moduleFilter === "All" || item.module === moduleFilter;

      return matchesSearch && matchesStatus && matchesRole && matchesModule;
    });
  }, [activities, search, statusFilter, roleFilter, moduleFilter]);

  const countByStatus = (status) =>
    activities.filter((item) => item.status === status).length;

  const exportCSV = () => {
    const headers = [
      "Activity ID",
      "User",
      "Email",
      "Role",
      "Shop",
      "Module",
      "Action",
      "Status",
      "Date",
      "Time",
      "IP Address",
    ];

    const rows = filteredActivities.map((item) => [
      item.id,
      item.user,
      item.email,
      item.role,
      item.shop,
      item.module,
      item.action,
      item.status,
      item.date,
      item.time,
      item.ip,
    ]);

    const csvContent = [headers, ...rows]
      .map((row) =>
        row.map((value) => `"${String(value).replace(/"/g, '""')}"`).join(",")
      )
      .join("\n");

    const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");

    link.href = url;
    link.download = "platform-activity-report.csv";
    link.click();

    URL.revokeObjectURL(url);
  };

  const clearFilters = () => {
    setSearch("");
    setStatusFilter("All");
    setRoleFilter("All");
    setModuleFilter("All");
  };

  const detailRows = selectedActivity
    ? [
        ["User", selectedActivity.user],
        ["Email", selectedActivity.email],
        ["Role", selectedActivity.role],
        ["Shop", selectedActivity.shop],
        ["Module", selectedActivity.module],
        ["Action", selectedActivity.action],
        ["Date", selectedActivity.date],
        ["Time", selectedActivity.time],
        ["IP Address", selectedActivity.ip],
      ]
    : [];

  return (
    <div className={pageStack}>
      {/* HEADER */}

      <PageHeader
        title="Activity Monitoring"
        subtitle="Monitor user activities, platform events, and security events."
      >
        <button type="button" className={btnSecondary} onClick={exportCSV}>
          <Download size={17} />
          Export CSV
        </button>
      </PageHeader>

      {/* STATS */}

      <SummaryGrid>
        <SummaryCard
          icon={Activity}
          tone="blue"
          label="Total Activities"
          value={activities.length}
        />
        <SummaryCard
          icon={CheckCircle}
          tone="green"
          label="Successful"
          value={countByStatus("Success")}
        />
        <SummaryCard
          icon={XCircle}
          tone="red"
          label="Failed Activities"
          value={countByStatus("Failed")}
        />
        <SummaryCard
          icon={AlertTriangle}
          tone="amber"
          label="Warnings"
          value={countByStatus("Warning")}
        />
      </SummaryGrid>

      {/* LOG TABLE */}

      <section className={panelClass}>
        <PanelHeading
          title="Platform Activity Logs"
          subtitle={`Showing ${filteredActivities.length} of ${activities.length} records`}
          badge="Demo Data"
        />

        <div className={toolbarClass}>
          <SearchBox
            value={search}
            onChange={setSearch}
            placeholder="Search user, shop, action or ID..."
            width={280}
          />

          <FilterSelect
            value={statusFilter}
            onChange={setStatusFilter}
            allLabel="All Statuses"
            options={statusOptions}
          />

          <FilterSelect
            value={roleFilter}
            onChange={setRoleFilter}
            allLabel="All Roles"
            options={roleOptions}
          />

          <FilterSelect
            value={moduleFilter}
            onChange={setModuleFilter}
            allLabel="All Modules"
            options={moduleOptions}
          />

          <button type="button" className={btnSecondary} onClick={clearFilters}>
            <Filter size={15} />
            Clear
          </button>
        </div>

        <TableWrap minWidth={950} headings={tableHeadings}>
          {filteredActivities.length > 0 ? (
            filteredActivities.map((item) => (
              <tr key={item.id} className={rowClass}>
                <td className={`${tdClass} font-semibold text-blue-600`}>
                  {item.id}
                </td>

                <td className={tdClass}>
                  <div className="flex items-center gap-2.5">
                    <div className="flex size-8 shrink-0 items-center justify-center rounded-full bg-blue-50 text-xs font-bold text-blue-600">
                      {item.user.charAt(0)}
                    </div>
                    <div>
                      <strong className="block text-xs text-slate-800">
                        {item.user}
                      </strong>
                      <small className="text-[10px] text-slate-400">
                        {item.role}
                      </small>
                    </div>
                  </div>
                </td>

                <td className={`${tdClass} text-slate-600`}>{item.shop}</td>

                <td className={tdClass}>
                  <StatusBadge tone="slate">{item.module}</StatusBadge>
                </td>

                <td className={`${tdClass} text-slate-600`}>{item.action}</td>

                <td className={tdClass}>
                  <ActivityStatus status={item.status} />
                </td>

                <td className={tdClass}>
                  <strong className="block text-xs text-slate-800">
                    {item.date}
                  </strong>
                  <small className="text-[10px] text-slate-400">
                    {item.time}
                  </small>
                </td>

                <td className={tdClass}>
                  <button
                    type="button"
                    className={iconButtonHover}
                    title="View details"
                    onClick={() => setSelectedActivity(item)}
                  >
                    <Eye size={17} />
                  </button>
                </td>
              </tr>
            ))
          ) : (
            <tr>
              <td
                colSpan={tableHeadings.length}
                className="px-[15px] py-10 text-center text-xs text-slate-400"
              >
                No activities found.
              </td>
            </tr>
          )}
        </TableWrap>
      </section>

      {/* DETAILS MODAL */}

      {selectedActivity && (
        <Modal
          title="Activity Details"
          subtitle={selectedActivity.id}
          size="lg"
          onClose={() => setSelectedActivity(null)}
        >
          <div className="mb-3">
            <ActivityStatus status={selectedActivity.status} />
          </div>

          <div className="grid grid-cols-1 gap-x-5 border-t border-slate-200 min-[481px]:grid-cols-2">
            {detailRows.map(([label, value]) => (
              <div
                key={label}
                className="flex flex-col gap-1.5 border-b border-slate-200 py-[13px]"
              >
                <span className="text-[11px] text-slate-500">{label}</span>
                <strong className="text-[13px] font-semibold [overflow-wrap:anywhere] text-slate-800">
                  {value}
                </strong>
              </div>
            ))}
          </div>

          <div className="mt-4 rounded-lg border border-slate-200 bg-slate-50 p-3.5">
            <span className="text-[11px] text-slate-500">Description</span>
            <p className="mt-1.5 text-xs leading-relaxed text-slate-700">
              {selectedActivity.description}
            </p>
          </div>

          <button
            type="button"
            className={`${btnPrimary} mt-5 w-full`}
            onClick={() => setSelectedActivity(null)}
          >
            Close
          </button>
        </Modal>
      )}
    </div>
  );
}