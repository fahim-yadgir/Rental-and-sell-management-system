
import {
  createContext,
  useContext,
  useState,
  useEffect,
} from "react";

const AuthContext = createContext(null);

const STORAGE_KEY = "rent_sell_user";

export function AuthProvider({ children }) {
  const [user, setUser] = useState(() => {
    try {
      const savedUser = localStorage.getItem(STORAGE_KEY);
      return savedUser ? JSON.parse(savedUser) : null;
    } catch {
      return null;
    }
  });

  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setLoading(false);
  }, []);

  // Login
  const login = ({ email, password, role }) => {
    if (!email?.trim() || !password?.trim()) {
      return {
        success: false,
        message: "Email and password are required.",
      };
    }

    if (!["super-admin", "owner", "staff"].includes(role)) {
      return {
        success: false,
        message: "Invalid account role.",
      };
    }

    // Frontend demo authentication only.
    // Replace with secure backend authentication later.
    const loggedInUser = {
      id: `USER-${Date.now()}`,
      name:
        role === "super-admin"
          ? "Super Admin"
          : role === "owner"
          ? "Shop Owner"
          : "Staff Member",
      email: email.trim(),
      role,
      shopId: role === "super-admin" ? null : "DEMO-SHOP-001",
    };

    localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify(loggedInUser)
    );

    setUser(loggedInUser);

    return {
      success: true,
      user: loggedInUser,
    };
  };

  // Logout
  const logout = () => {
    localStorage.removeItem(STORAGE_KEY);
    setUser(null);
  };

  // Role checks
  const isSuperAdmin = user?.role === "super-admin";
  const isOwner = user?.role === "owner";
  const isStaff = user?.role === "staff";

  const hasRole = (...roles) => {
    return Boolean(user && roles.includes(user.role));
  };

  const value = {
    user,
    loading,
    login,
    logout,
    hasRole,
    isSuperAdmin,
    isOwner,
    isStaff,
    isAuthenticated: Boolean(user),
  };

  return (
    <AuthContext.Provider value={value}>
      {children}
    </AuthContext.Provider>
  );
}

// Custom hook
export function useAuth() {
  const context = useContext(AuthContext);

  if (!context) {
    throw new Error(
      "useAuth must be used inside AuthProvider"
    );
  }

  return context;
}

export default AuthContext;
