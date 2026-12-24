import { Navigate, useLocation } from "react-router-dom";
import { useAuth } from "../context/AuthContext";

export default function ProtectedRoute({
  children,
  allowedRoles,
}) {
  const { user, loading, isAuthenticated } = useAuth();
  const location = useLocation();

  // Wait until authentication state is loaded
    if (loading) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center gap-3.5 bg-slate-50 text-[13px] text-slate-500">
        <div className="size-9 animate-spin rounded-full border-4 border-slate-200 border-t-blue-600" />
        <p>Loading your workspace...</p>
      </div>
    );
  }

  // Redirect users who are not logged in
  if (!isAuthenticated) {
    return (
      <Navigate
        to={localStorage.getItem("rent_sell_last_role") === "staff" ? "/staff-login" : "/login"}
        replace
        state={{ from: location }}
      />
    );
  }

    // Check role permissions
  if (allowedRoles && !allowedRoles.includes(user.role)) {
    const home = user.role === "super-admin" ? "/super-admin" : "/dashboard";
    return <Navigate to={home} replace />;
  }

  return children;
}