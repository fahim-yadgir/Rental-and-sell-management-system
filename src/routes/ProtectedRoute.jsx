import { Navigate, useLocation } from "react-router-dom";
import { useAuth } from "../context/AuthContext";

import {
  hasPermission,
  moduleForPath,
  getFirstAllowedPath,
} from "../utils/permissions";

export default function ProtectedRoute({
  children,
  allowedRoles,
}) {
  const { user, loading, isAuthenticated } = useAuth();
  const location = useLocation();

  // Wait for authentication.
  if (loading) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center gap-3.5 bg-slate-50 text-[13px] text-slate-500">
        <div className="size-9 animate-spin rounded-full border-4 border-slate-200 border-t-blue-600" />
        <p>Loading your workspace...</p>
      </div>
    );
  }

  // User must be logged in.
  if (!isAuthenticated) {
    return (
      <Navigate
        to="/login"
        replace
        state={{ from: location }}
      />
    );
  }

  // Check user role.
  if (allowedRoles && !allowedRoles.includes(user.role)) {
    const home =
      user.role === "super-admin"
        ? "/super-admin"
        : "/dashboard";

    return <Navigate to={home} replace />;
  }

  // Check staff module permissions.
  if (user.role === "staff") {
    const module = moduleForPath(location.pathname);

    if (module && !hasPermission(user, module, "view")) {
      const allowedPath = getFirstAllowedPath(user);

      if (allowedPath) {
        return (
          <Navigate
            to={allowedPath}
            replace
            state={{ permissionDenied: true }}
          />
        );
      }

      // Staff has no page permissions.
      return (
        <div className="flex min-h-screen items-center justify-center bg-slate-50 px-4">
          <div className="max-w-md rounded-xl border border-slate-200 bg-white p-8 text-center shadow-sm">
            <h2 className="text-lg font-semibold text-slate-800">
              Access Restricted
            </h2>

            <p className="mt-2 text-sm text-slate-500">
              You have not been assigned access to any modules.
              Please contact your Owner.
            </p>
          </div>
        </div>
      );
    }
  }

  return children;
}