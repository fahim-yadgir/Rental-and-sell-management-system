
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
      <div className="auth-loading">
        <div className="auth-spinner" />
        <p>Loading your workspace...</p>
      </div>
    );
  }

  // Redirect users who are not logged in
  if (!isAuthenticated) {
    return (
      <Navigate
        to="/login"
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
