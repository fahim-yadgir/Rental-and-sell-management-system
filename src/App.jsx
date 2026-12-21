
import { Navigate, Route, Routes } from "react-router-dom";

import { useAuth } from "./context/AuthContext";
import ProtectedRoute from "./routes/ProtectedRoute";
import AdminLayout from "./layouts/AdminLayout";

import Login from "./pages/auth/Login";

import Dashboard from "./pages/dashboard/Dashboard";
import Products from "./pages/products/Products";
import Sales from "./pages/sales/Sales";
import Rentals from "./pages/rentals/Rentals";
import Contacts from "./pages/contacts/Contacts";
import Spending from "./pages/spending/Spending";
import Payments from "./pages/payments/Payments";
import Alerts from "./pages/alerts/Alerts";
import Reports from "./pages/reports/Reports";
import Staff from "./pages/staff/Staff";
import Settings from "./pages/settings/Settings";

import SuperAdminDashboard from "./pages/super-admin/SuperAdminDashboard";
import Shops from "./pages/super-admin/Shops";
import Owners from "./pages/super-admin/Owners";
import Subscriptions from "./pages/super-admin/Subscriptions";
import Revenue from "./pages/super-admin/Revenue";
import PlatformReports from "./pages/super-admin/Reports";
import ActivityMonitoring from "./pages/super-admin/ActivityMonitoring";
import Support from "./pages/super-admin/Support";
import PlatformSettings from "./pages/super-admin/PlatformSettings";

const OWNER_STAFF = ["owner", "staff"];
const OWNER = ["owner"];
const SUPER_ADMIN = ["super-admin"];

const routes = [
  // Owner / Staff - individual staff permissions checked by ProtectedRoute
  { path: "dashboard", element: <Dashboard />, roles: OWNER_STAFF },
  { path: "products", element: <Products />, roles: OWNER_STAFF },
  { path: "sales", element: <Sales />, roles: OWNER_STAFF },
  { path: "rentals", element: <Rentals />, roles: OWNER_STAFF },
  { path: "contacts", element: <Contacts />, roles: OWNER_STAFF },
  { path: "customers", element: <Contacts />, roles: OWNER_STAFF },
  { path: "sales-billing", element: <Navigate to="/sales" replace />, roles: OWNER_STAFF },
  { path: "rental-billing", element: <Navigate to="/rentals" replace />, roles: OWNER_STAFF },
  { path: "alerts", element: <Alerts />, roles: OWNER_STAFF },

  // Owner / Staff - staff access depends on assigned permissions
  { path: "spending", element: <Spending />, roles: OWNER_STAFF },
  { path: "purchases", element: <Navigate to="/dashboard" replace />, roles: OWNER_STAFF },
  { path: "expenses", element: <Navigate to="/spending" replace />, roles: OWNER_STAFF },
  { path: "payments", element: <Payments />, roles: OWNER_STAFF },
  { path: "reports", element: <Reports />, roles: OWNER_STAFF },

  // Owner only
  { path: "staff", element: <Staff />, roles: OWNER },
  { path: "settings", element: <Settings />, roles: OWNER },
  { path: "suppliers", element: <Navigate to="/dashboard" replace />, roles: OWNER },

  // Super Admin
  { path: "super-admin", element: <SuperAdminDashboard />, roles: SUPER_ADMIN },
  { path: "shops", element: <Shops />, roles: SUPER_ADMIN },
  { path: "owners", element: <Owners />, roles: SUPER_ADMIN },
  { path: "subscriptions", element: <Subscriptions />, roles: SUPER_ADMIN },
  { path: "platform-revenue", element: <Revenue />, roles: SUPER_ADMIN },
  { path: "platform-reports", element: <PlatformReports />, roles: SUPER_ADMIN },
  { path: "activity", element: <ActivityMonitoring />, roles: SUPER_ADMIN },
  { path: "support", element: <Support />, roles: SUPER_ADMIN },
  { path: "platform-settings", element: <PlatformSettings />, roles: SUPER_ADMIN },
];

// Sends each role to its own home page
function HomeRedirect() {
  const { user } = useAuth();

  const home =
    user?.role === "super-admin"
      ? "/super-admin"
      : "/dashboard";

  return <Navigate to={home} replace />;
}

export default function App() {
  return (
    <Routes>
      <Route path="/login" element={<Login />} />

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
            element={
              <ProtectedRoute allowedRoles={roles}>
                {element}
              </ProtectedRoute>
            }
          />
        ))}

        <Route path="*" element={<HomeRedirect />} />
      </Route>

      <Route path="*" element={<Navigate to="/login" replace />} />
    </Routes>
  );
}
