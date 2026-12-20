
import { useMemo, useState } from "react";
import {
  Activity,
  Search,
  Filter,
  Download,
  Eye,
  X,
  User,
  Store,
  CalendarDays,
  Clock,
  ShieldCheck,
  LogIn,
  Settings,
  CreditCard,
  Package,
  RefreshCw,
} from "lucide-react";
import "../../styles/super-admin-activity.css";

const initialActivities = [
  {
    id: 1,
    user: "Rahul Sharma",
    role: "Owner",
    shop: "Tech World",
    action: "Owner Login",
    module: "Authentication",
    description: "Owner logged into the platform.",
    date: "2026-12-20",
    time: "09:30 AM",
    status: "Success",
    ip: "192.168.1.10",
  },
  {
    id: 2,
    user: "Amit Patil",
    role: "Owner",
    shop: "Modern Furniture",
    action: "Subscription Updated",
    module: "Subscription",
    description: "Subscription plan changed from Basic to Plus.",
    date: "2026-12-19",
    time: "04:15 PM",
    status: "Success",
    ip: "192.168.1.15",
  },
  {
    id: 3,
    user: "Sameer Khan",
    role: "Staff",
    shop: "Camera House",
    action: "Product Added",
    module: "Inventory",
    description: "New camera product added to inventory.",
    date: "2026-12-19",
    time: "02:20 PM",
    status: "Success",
    ip: "192.168.1.20",
  },
  {
    id: 4,
    user: "Vijay More",
    role: "Owner",
    shop: "Tool Rental Hub",
    action: "Failed Login",
    module: "Authentication",
    description: "Unsuccessful login attempt.",
    date: "2026-12-18",
    time: "11:45 AM",
    status: "Failed",
    ip: "192.168.1.25",
  },
  {
    id: 5,
    user: "Rohit Joshi",
    role: "Owner",
    shop: "Event Solutions",
    action: "Payment Received",
    module: "Payments",
    description: "Subscription payment successfully received.",
    date: "2026-12-18",
    time: "10:30 AM",
    status: "Success",
    ip: "192.168.1.30",
  },
  {
    id: 6,
    user: "Sahil Shaikh",
    role: "Staff",
    shop: "City Electronics",
    action: "Rental Created",
    module: "Rentals",
    description: "A new customer rental record was created.",
    date: "2026-12-17",
    time: "05:10 PM",
    status: "Success",
    ip: "192.168.1.35",
  },
  {
    id: 7,
    user: "Nikhil Desai",
    role: "Owner",
    shop: "Royal Decor",
    action: "Settings Updated",
    module: "Settings",
    description: "Business profile settings were updated.",
    date: "2026-12-17",
    time: "01:25 PM",
    status: "Success",
    ip: "192.168.1.40",
  },
  {
    id: 8,
    user: "Akash Jadhav",
    role: "Staff",
    shop: "Furniture Point",
    action: "Logout",
    module: "Authentication",
    description: "User logged out of the platform.",
    date: "2026-12-16",
    time: "06:00 PM",
    status: "Success",
    ip: "192.168.1.45",
  },
  {
    id: 9,
    user: "Rahul Sharma",
    role: "Owner",
    shop: "Tech World",
    action: "Payment Failed",
    module: "Payments",
    description: "Subscription payment could not be processed.",
    date: "2026-12-15",
    time: "03:45 PM",
    status: "Failed",
    ip: "192.168.1.10",
  },
];

const getActionIcon = (action) => {
  if (action.toLowerCase().includes("login")) return LogIn;
  if (action.toLowerCase().includes("payment")) return CreditCard;
  if (action.toLowerCase().includes("product")) return Package;
  if (action.toLowerCase().includes("settings")) return Settings;
  if (action.toLowerCase().includes("subscription")) return CreditCard;
  return Activity;
};

export default function ActivityMonitoring() {
  const [activities] = useState(initialActivities);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("All");
  const [roleFilter, setRoleFilter] = useState("All");
  const [moduleFilter, setModuleFilter] = useState("All");
  const [selectedActivity, setSelectedActivity] = useState(null);

  const filteredActivities = useMemo(() => {
    return activities.filter((item) => {
      const searchText = search.toLowerCase();

      const matchesSearch =
        item.user.toLowerCase().includes(searchText) ||
        item.shop.toLowerCase().includes(searchText) ||
        item.action.toLowerCase().includes(searchText) ||
        item.module.toLowerCase().includes(searchText);

      const matchesStatus =
        statusFilter === "All" || item.status === statusFilter;

      const matchesRole =
        roleFilter === "All" || item.role === roleFilter;

      const matchesModule =
        moduleFilter === "All" || item.module === moduleFilter;

      return matchesSearch && matchesStatus && matchesRole && matchesModule;
    });
  }, [activities, search, statusFilter, roleFilter, moduleFilter]);

  const successfulCount = activities.filter(
    (item) => item.status === "Success"
  ).length;

  const failedCount = activities.filter(
    (item) => item.status === "Failed"
  ).length;

  const uniqueUsers = new Set(activities.map((item) => item.user)).size;

  const exportCSV = () => {
    const headers = [
      "User",
      "Role",
      "Shop",
      "Action",
      "Module",
      "Description",
      "Date",
      "Time",
      "Status",
      "IP Address",
    ];

    const rows = filteredActivities.map((item) => [
      item.user,
      item.role,
      item.shop,
      item.action,
      item.module,
      item.description,
      item.date,
      item.time,
      item.status,
      item.ip,
    ]);

    const csv = [headers, ...rows]
      .map((row) =>
        row.map((value) => `"${String(value).replace(/"/g, '""')}"`).join(",")
      )
      .join("\n");

    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = "platform-activity-log.csv";
    link.click();
    URL.revokeObjectURL(url);
  };

  const resetFilters = () => {
    setSearch("");
    setStatusFilter("All");
    setRoleFilter("All");
    setModuleFilter("All");
  };

  return (
    <div className="sa-activity-page">
      <div className="sa-activity-header">
        <div>
          <h1>Activity Monitoring</h1>
          <p>Monitor platform activity and review user actions.</p>
        </div>

        <button className="sa-activity-export-btn" onClick={exportCSV}>
          <Download size={16} />
          Export Activity
        </button>
      </div>

      <div className="sa-activity-notice">
        <ShieldCheck size={18} />
        <div>
          <strong>Platform audit overview</strong>
          <p>
            This page displays sample activity records. In production, audit
            records should be generated and stored by the backend.
          </p>
        </div>
      </div>

      <div className="sa-activity-stats">
        <div className="sa-activity-stat-card">
          <div className="sa-activity-stat-icon total">
            <Activity size={20} />
          </div>
          <div>
            <span>Total Activities</span>
            <h2>{activities.length}</h2>
            <small>Sample audit records</small>
          </div>
        </div>

        <div className="sa-activity-stat-card">
          <div className="sa-activity-stat-icon success">
            <ShieldCheck size={20} />
          </div>
          <div>
            <span>Successful Activities</span>
            <h2>{successfulCount}</h2>
            <small>Completed actions</small>
          </div>
        </div>

        <div className="sa-activity-stat-card">
          <div className="sa-activity-stat-icon failed">
            <X size={20} />
          </div>
          <div>
            <span>Failed Activities</span>
            <h2>{failedCount}</h2>
            <small>Unsuccessful actions</small>
          </div>
        </div>

        <div className="sa-activity-stat-card">
          <div className="sa-activity-stat-icon users">
            <UsersIcon />
          </div>
          <div>
            <span>Unique Users</span>
            <h2>{uniqueUsers}</h2>
            <small>Users in sample records</small>
          </div>
        </div>
      </div>

      <div className="sa-activity-card">
        <div className="sa-activity-section-header">
          <div>
            <h3>Activity Logs</h3>
            <p>Review user actions across registered shops.</p>
          </div>
          <span className="sa-activity-record-count">
            {filteredActivities.length} records
          </span>
        </div>

        <div className="sa-activity-filters">
          <div className="sa-activity-search">
            <Search size={16} />
            <input
              type="text"
              placeholder="Search user, shop or action..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>

          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
          >
            <option value="All">All Status</option>
            <option value="Success">Success</option>
            <option value="Failed">Failed</option>
          </select>

          <select
            value={roleFilter}
            onChange={(e) => setRoleFilter(e.target.value)}
          >
            <option value="All">All Roles</option>
            <option value="Owner">Owner</option>
            <option value="Staff">Staff</option>
          </select>

          <select
            value={moduleFilter}
            onChange={(e) => setModuleFilter(e.target.value)}
          >
            <option value="All">All Modules</option>
            <option value="Authentication">Authentication</option>
            <option value="Subscription">Subscription</option>
            <option value="Inventory">Inventory</option>
            <option value="Payments">Payments</option>
            <option value="Rentals">Rentals</option>
            <option value="Settings">Settings</option>
          </select>

          <button
            className="sa-activity-reset-btn"
            onClick={resetFilters}
            title="Reset filters"
          >
            <RefreshCw size={15} />
          </button>
        </div>

        <div className="sa-activity-table-wrapper">
          <table className="sa-activity-table">
            <thead>
              <tr>
                <th>User</th>
                <th>Shop</th>
                <th>Activity</th>
                <th>Module</th>
                <th>Date & Time</th>
                <th>Status</th>
                <th>Details</th>
              </tr>
            </thead>

            <tbody>
              {filteredActivities.length > 0 ? (
                filteredActivities.map((item) => {
                  const ActionIcon = getActionIcon(item.action);

                  return (
                    <tr key={item.id}>
                      <td>
                        <div className="sa-activity-user">
                          <div className="sa-activity-avatar">
                            {item.user.charAt(0)}
                          </div>
                          <div>
                            <strong>{item.user}</strong>
                            <span>{item.role}</span>
                          </div>
                        </div>
                      </td>

                      <td>{item.shop}</td>

                      <td>
                        <div className="sa-activity-action">
                          <ActionIcon size={15} />
                          {item.action}
                        </div>
                      </td>

                      <td>{item.module}</td>

                      <td>
                        <div className="sa-activity-date">
                          <span>{item.date}</span>
                          <small>{item.time}</small>
                        </div>
                      </td>

                      <td>
                        <span
                          className={`sa-activity-status ${item.status.toLowerCase()}`}
                        >
                          {item.status}
                        </span>
                      </td>

                      <td>
                        <button
                          className="sa-activity-view-btn"
                          onClick={() => setSelectedActivity(item)}
                          title="View activity details"
                        >
                          <Eye size={16} />
                        </button>
                      </td>
                    </tr>
                  );
                })
              ) : (
                <tr>
                  <td colSpan="7" className="sa-activity-empty">
                    No activity records found.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {selectedActivity && (
        <div
          className="sa-activity-modal-overlay"
          onClick={() => setSelectedActivity(null)}
        >
          <div
            className="sa-activity-modal"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="sa-activity-modal-header">
              <div>
                <h2>Activity Details</h2>
                <p>Audit record #{selectedActivity.id}</p>
              </div>
              <button onClick={() => setSelectedActivity(null)}>
                <X size={19} />
              </button>
            </div>

            <div className="sa-activity-detail-grid">
              <div>
                <span>User</span>
                <strong>{selectedActivity.user}</strong>
              </div>
              <div>
                <span>Role</span>
                <strong>{selectedActivity.role}</strong>
              </div>
              <div>
                <span>Shop</span>
                <strong>{selectedActivity.shop}</strong>
              </div>
              <div>
                <span>Action</span>
                <strong>{selectedActivity.action}</strong>
              </div>
              <div>
                <span>Module</span>
                <strong>{selectedActivity.module}</strong>
              </div>
              <div>
                <span>Status</span>
                <strong>{selectedActivity.status}</strong>
              </div>
              <div>
                <span>Date</span>
                <strong>{selectedActivity.date}</strong>
              </div>
              <div>
                <span>Time</span>
                <strong>{selectedActivity.time}</strong>
              </div>
              <div>
                <span>IP Address</span>
                <strong>{selectedActivity.ip}</strong>
              </div>
            </div>

            <div className="sa-activity-description">
              <span>Description</span>
              <p>{selectedActivity.description}</p>
            </div>

            <div className="sa-activity-modal-footer">
              <button onClick={() => setSelectedActivity(null)}>
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function UsersIcon() {
  return <User size={20} />;
}
