import {
  createContext,
  useContext,
  useState,
  useEffect,
} from "react";

import { getStored, useStored } from "../data/store";
import { initialStaff, defaultSettings } from "../data/sampleData";
import { hashPassword } from "../data/staffAuth";
import { openOwnerShop, findStaff } from "../data/shopAccounts";
import { isGmail, verifyOtp } from "../data/otp";
import { ownerProblem } from "../data/shopAccounts";
import { logActivity } from "../data/activityLog";

const AuthContext = createContext(null);

const STORAGE_KEY = "rent_sell_user";
const LAST_ROLE_KEY = "rent_sell_last_role";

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
  const [staffList] = useStored("staff", initialStaff);

  useEffect(() => {
    setLoading(false);
  }, []);

  // Login
  const login = async ({ email, password, otp, role, phone }) => {
    if (!email?.trim() || (role === "super-admin" && !password)) {
      return {
        success: false,
        message: "Email and password are required.",
      };
    }

    if (role === "staff") {
      return {
        success: false,
        message: "Staff must sign in from the Staff login page.",
      };
    }

    if (!["super-admin", "owner"].includes(role)) {
      return {
        success: false,
        message: "Invalid account role.",
      };
    }

    const fail = (message) => ({ success: false, message });

    if (role === "super-admin") {
      // The first password used here becomes the admin password
      if (password.length < 8) return fail("Use a password of at least 8 characters.");
      const hash = await hashPassword(password);
      const saved = localStorage.getItem("rentsell:adminHash");
      if (saved && saved !== hash) return fail("Incorrect password.");
      localStorage.setItem("rentsell:adminHash", hash);
    } else {
      if (!isGmail(email)) return fail("Use your Gmail address.");
      const problem = ownerProblem(email);
      if (problem) return fail(problem);
      if (!verifyOtp(email, otp)) return fail("Wrong or expired code. Send a new OTP.");
    }

    // Frontend demo authentication only.
    // Replace with secure backend authentication later.
    const shop = role === "owner" ? openOwnerShop(email.trim(), phone?.trim()) : {};
    const loggedInUser = {
      id: `USER-${Date.now()}`,
      name:
        role === "super-admin"
          ? "Super Admin"
          : role === "owner"
          ? shop.name || "Shop Owner"
          : "Staff Member",
      email: email.trim(),
      phone: phone?.trim() || "",
      role,
      shopKey: shop.shopKey,
      shopId: role === "super-admin" ? null : "DEMO-SHOP-001",
    };

    localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify(loggedInUser)
    );
    localStorage.setItem(LAST_ROLE_KEY, role);

    logActivity({
      user: loggedInUser.name,
      email: loggedInUser.email,
      role: role === "owner" ? "Owner" : "Super Admin",
      shop: role === "owner" ? getStored("settings", defaultSettings).business.name : "Platform",
      action: "Signed in",
    });

    setUser(loggedInUser);

    return {
      success: true,
      user: loggedInUser,
    };
  };

  // Staff login: checks the account the owner created on the Staff page
  const loginStaff = async ({ email, otp }) => {
    if (!email?.trim() || !isGmail(email)) {
      return { success: false, message: "Use your Gmail address." };
    }

    localStorage.removeItem(STORAGE_KEY); // start from the first shop's staff list
    const wanted = email.trim().toLowerCase();
    const first = getStored("staff", initialStaff).find(
      (item) => item.email.toLowerCase() === wanted
    );
    const other = first ? null : findStaff(wanted);
    const member = first ?? other?.member;

    const fail = (message) => {
      logActivity({ user: member?.name, email: wanted, role: "Staff", action: "Sign in failed", status: "Failed" });
      return { success: false, message };
    };

    if (!member) {
      return fail("No staff account found with this email. Ask your shop owner to add you.");
    }
    if (!verifyOtp(wanted, otp)) {
      return fail("Wrong or expired code. Send a new OTP.");
    }
    if (member.status !== "Active") {
      return fail("This account is inactive. Contact your shop owner.");
    }

    const staffUser = {
      id: `STAFF-${member.id}`,
      staffId: member.id,
      name: member.name,
      email: member.email,
      phone: member.phone,
      role: "staff",
      shopKey: other?.shopKey,
      branchId: member.branchId,
      shopId: "DEMO-SHOP-001",
    };

    localStorage.setItem(STORAGE_KEY, JSON.stringify(staffUser));
    localStorage.setItem(LAST_ROLE_KEY, "staff");
    logActivity({
      user: staffUser.name,
      email: staffUser.email,
      role: "Staff",
      shop: getStored("settings", defaultSettings).business.name,
      action: "Signed in",
    });
    setUser(staffUser);

    return { success: true, user: staffUser };
  };

  // Logout
  const logout = () => {
    localStorage.removeItem(STORAGE_KEY);
    setUser(null);
  };

  // Owner switched this staff account off or deleted it: sign them out
  useEffect(() => {
    if (user?.role !== "staff") return;
    const member = staffList.find((item) => item.id === user.staffId);
    if (!member || member.status !== "Active") logout();
  }, [staffList, user]);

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
    loginStaff,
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