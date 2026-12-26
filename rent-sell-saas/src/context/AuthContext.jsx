import {
  createContext,
  useContext,
  useState,
  useEffect,
} from "react";

import { getStored, useStored } from "../data/store";
import { initialStaff, defaultSettings } from "../data/sampleData";
import { openOwnerShop, findStaff } from "../data/shopAccounts";
import { isGmail, verifyOtp } from "../data/otp";
import { api } from "../api/client";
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

  // Owner and Super Admin sign in through the backend
  const finishSignIn = (account, phone) => {
    const role = account.role === "super_admin" ? "super-admin" : account.role;
    // Business records still live in this browser until their backend modules exist
    const shop = role === "owner" ? openOwnerShop(account.email, phone) : {};
    const loggedInUser = {
      id: account.id,
      name: account.name,
      email: account.email,
      phone: phone || "",
      role,
      server: true,
      shopKey: shop.shopKey,
      shopId: role === "super-admin" ? null : "DEMO-SHOP-001",
    };

    localStorage.setItem(STORAGE_KEY, JSON.stringify(loggedInUser));
    localStorage.setItem(LAST_ROLE_KEY, role);
    logActivity({
      user: loggedInUser.name,
      email: loggedInUser.email,
      role: role === "owner" ? "Owner" : "Super Admin",
      shop: role === "owner" ? getStored("settings", defaultSettings).business.name : "Platform",
      action: "Signed in",
    });
    setUser(loggedInUser);
    return { success: true, user: loggedInUser };
  };

  // Steps: sign in (or register), then enter the emailed code when asked
  const login = async ({ email, password, role, phone, code, register }) => {
    const address = email.trim().toLowerCase();
    try {
      let data;
      if (register && !code) {
        await api("/auth/register", { method: "POST", body: { ...register, phone, email: address, password } });
        return { success: true, needsCode: true };
      }
      if (register) {
        data = await api("/auth/register/verify", { method: "POST", body: { email: address, code, password } });
      } else if (code) {
        data = await api("/auth/login/verify", { method: "POST", body: { email: address, code } });
      } else {
        data = await api("/auth/login", { method: "POST", body: { email: address, password } });
        if (data.otpRequired) return { success: true, needsCode: true };
      }

      const actual = data.user.role === "super_admin" ? "super-admin" : data.user.role;
      if (actual !== role) {
        await api("/auth/logout", { method: "POST", csrf: data.csrfToken });
        return { success: false, message: "This account has a different role. Choose it above." };
      }
      return finishSignIn(data.user, phone);
    } catch (error) {
      return { success: false, message: error.message };
    }
  };

  // A saved sign-in is only kept while the server session is alive
  useEffect(() => {
    if (!user?.server) return;
    api("/auth/me").catch((error) => {
      if (error.status === 401 || error.status === 403) {
        localStorage.removeItem(STORAGE_KEY);
        setUser(null);
      }
    });
  }, [user?.id]);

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
    if (user?.server) {
      api("/auth/me")
        .then(({ csrfToken }) => api("/auth/logout", { method: "POST", csrf: csrfToken }))
        .catch(() => {});
    }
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