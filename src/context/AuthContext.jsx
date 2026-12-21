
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
    let staffAccount = null;
    if (role === "staff") {
      let savedStaff = [];
      try {
        savedStaff = JSON.parse(localStorage.getItem("rentsell:staff") || "[]");
      } catch {
        savedStaff = [];
      }
      staffAccount = savedStaff.find(
        (member) => member.email?.toLowerCase() === email.trim().toLowerCase()
      );
      if (!staffAccount) {
        return { success: false, message: "No staff account found for this email. Ask the Owner to create your account." };
      }
      if (staffAccount.status !== "Active") {
        return { success: false, message: "Your staff account is inactive. Contact the Owner." };
      }
      if (staffAccount.password && staffAccount.password !== password) {
        return { success: false, message: "Incorrect staff password." };
      }
    }

    const loggedInUser = {
      id: staffAccount?.id || `USER-${Date.now()}`,
      name: staffAccount?.name || (role === "super-admin" ? "Super Admin" : role === "owner" ? "Shop Owner" : "Staff Member"),
      email: email.trim(),
      role,
      permissions: staffAccount?.permissions || {},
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
