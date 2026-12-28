import { lazy } from "react";
import { Navigate, Route, Routes } from "react-router-dom";

import { useAuth } from "./context/AuthContext";
import { useCan } from "./data/useCan";
import { planHasExtras } from "./utils/permissions";
import ProtectedRoute from "./routes/ProtectedRoute";
import AdminLayout from "./layouts/AdminLayout";

import Login from "./pages/auth/Login";
import StaffLogin from "./pages/auth/StaffLogin";

const StaffDashboard = lazy(() => import("./pages/staff-portal/StaffDashboard"));
const Automation = lazy(() => import("./pages/whatsapp/Automation"));
const Wallet = lazy(() => import("./pages/whatsapp/Wallet"));
const WhatsAppAdmin = lazy(() => import("./pages/super-admin/WhatsAppAdmin"));
const Dashboard = lazy(() => import("./pages/dashboard/Dashboard"));
const Products = lazy(() => import("./pages/products/Products"));
const Sales = lazy(() => import("./pages/sales/Sales"));
const Rentals = lazy(() => import("./pages/rentals/Rentals"));
const Contacts = lazy(() => import("./pages/contacts/Contacts"));
const Spending = lazy(() => import("./pages/spending/Spending"));
const Payments = lazy(() => import("./pages/payments/Payments"));
const Alerts = lazy(() => import("./pages/alerts/Alerts"));
const Reports = lazy(() => import("./pages/reports/Reports"));
const Staff = lazy(() => import("./pages/staff/Staff"));
const Branches = lazy(() => import("./pages/branches/Branches"));
const Settings = lazy(() => import("./pages/settings/Settings"));
const ServerAdmin = lazy(() => import("./pages/super-admin/ServerAdmin"));
const SuperAdminDashboard = lazy(() => import("./pages/super-admin/SuperAdminDashboard"));
const Shops = lazy(() => import("./pages/super-admin/Shops"));
const Subscriptions = lazy(() => import("./pages/super-admin/Subscriptions"));
const Revenue = lazy(() => import("./pages/super-admin/Revenue"));
const PlatformReports = lazy(() => import("./pages/super-admin/Reports"));
const ActivityMonitoring = lazy(() => import("./pages/super-admin/ActivityMonitoring"));
const Support = lazy(() => import("./pages/super-admin/Support"));
const PlatformSettings = lazy(() => import("./pages/super-admin/PlatformSettings"));



const OWNER_STAFF = ["owner", "staff"];
const OWNER = ["owner"];
const SUPER_ADMIN = ["super-admin"];

const routes = [
  // Owner / Staff
  { path: "dashboard", element: <RoleDashboard />, roles: OWNER_STAFF },
  { path: "products", element: <ByRole module="products" owner={<Products />} staff={<Products />} />, roles: OWNER_STAFF },
  { path: "sales", element: <ByRole module="sales" owner={<Sales />} staff={<Sales />} />, roles: OWNER_STAFF },
  { path: "rentals", element: <ByRole module="rentals" owner={<Rentals />} staff={<Rentals />} />, roles: OWNER_STAFF },
  { path: "spending", element: <Spending />, roles: OWNER },
  { path: "purchases", element: <Navigate to="/spending?tab=purchases" replace />, roles: OWNER },
  { path: "contacts", element: <Contacts />, roles: OWNER },
  { path: "customers", element: <Navigate to="/contacts?tab=customers" replace />, roles: OWNER },
  { path: "suppliers", element: <Navigate to="/contacts?tab=suppliers" replace />, roles: OWNER },
  { path: "sales-billing", element: <Navigate to="/sales" replace />, roles: OWNER_STAFF },
  { path: "rental-billing", element: <Navigate to="/rentals" replace />, roles: OWNER_STAFF },
  { path: "expenses", element: <Navigate to="/spending?tab=expenses" replace />, roles: OWNER },
  { path: "payments", element: <Payments />, roles: OWNER },
  { path: "alerts", element: <PlusOnly><ByRole module="notifications" owner={<Alerts />} staff={<Alerts />} /></PlusOnly>, roles: OWNER_STAFF },
  { path: "reports", element: <Reports />, roles: OWNER },

  // Owner only
  { path: "staff", element: <Staff />, roles: OWNER },
  { path: "settings", element: <Settings />, roles: OWNER },
  { path: "branches", element: <Branches />, roles: OWNER },
  { path: "whatsapp", element: <Automation />, roles: OWNER },
  { path: "whatsapp-wallet", element: <Wallet />, roles: OWNER },
  { path: "whatsapp-admin", element: <WhatsAppAdmin />, roles: SUPER_ADMIN },

  // Super admin
  { path: "super-admin", element: <BySession server="dashboard" local={<SuperAdminDashboard />} />, roles: SUPER_ADMIN },
  { path: "shops", element: <Shops />, roles: SUPER_ADMIN },
  { path: "owners", element: <Navigate to="/shops" replace />, roles: SUPER_ADMIN },
  { path: "help", element: <ServerAdmin page="help" />, roles: ["owner"] },
  { path: "subscriptions", element: <BySession server="subscriptions" local={<Subscriptions />} />, roles: SUPER_ADMIN },
  { path: "platform-revenue", element: <BySession server="revenue" local={<Revenue />} />, roles: SUPER_ADMIN },
  { path: "platform-reports", element: <BySession server="reports" local={<PlatformReports />} />, roles: SUPER_ADMIN },
  { path: "activity", element: <BySession server="activity" local={<ActivityMonitoring />} />, roles: SUPER_ADMIN },
  { path: "support", element: <BySession server="support" local={<Support />} />, roles: SUPER_ADMIN },
  { path: "platform-settings", element: <BySession server="settings" local={<PlatformSettings />} />, roles: SUPER_ADMIN },
];

function PlusOnly({ children }) {
  if (planHasExtras()) return children;
  return <p className="text-sm text-slate-600">Alerts are available on the Plus and Pro plans. Upgrade to use them.</p>;
}

// Staff use their own copies of these pages (src/pages/staff-portal)
// Server sign-ins see live data; demo sessions keep the browser version
function BySession({ server, local }) {
  return useAuth().user?.server ? <ServerAdmin page={server} /> : local;
}

function ByRole({ owner, staff, module }) {
  const { user } = useAuth();
  const can = useCan();
  if (user?.role !== "staff") return owner;
  if (!can(module)) return <p className="text-sm text-slate-600">You do not have access to this page. Ask your shop owner.</p>;
  return staff;
}

// Staff get their own dashboard
function RoleDashboard() {
  return <ByRole module="dashboard" owner={<Dashboard />} staff={<StaffDashboard />} />;
}

// Sends each role to its own home page
function HomeRedirect() {
  const { user } = useAuth();
  const home = user?.role === "super-admin" ? "/super-admin" : "/dashboard";
  return <Navigate to={home} replace />;
}

export default function App() {
  return (
    <Routes>
      <Route path="/login" element={<Login />} />
      <Route path="/staff-login" element={<StaffLogin />} />

      <Route
        path="/"
        element={
          <ProtectedRoute>
            <AdminLayout />
          </ProtectedRoute>
        }
      >
        <Route index element={<HomeRedirect />} />

        {routes.map(({ path, element, roles }) => (
          <Route
            key={path}
            path={path}
            element={<ProtectedRoute allowedRoles={roles}>{element}</ProtectedRoute>}
          />
        ))}

        <Route path="*" element={<HomeRedirect />} />
      </Route>

      <Route path="*" element={<Navigate to="/login" replace />} />
    </Routes>
  );
}