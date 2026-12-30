import {
  createContext,
  useContext,
  useState,
  useEffect,
} from "react";

import { getStored } from "../data/store";
import { defaultSettings } from "../data/sampleData";
import { openOwnerShop } from "../data/shopAccounts";
import { api } from "../api/client";
import { logActivity } from "../data/activityLog";

const AuthContext = createContext(null);

const STORAGE_KEY = "rent_sell_user";
const LAST_ROLE_KEY = "rent_sell_last_role";

async function ownerPlan() {
  const { plan, subscription, staffLimit } = await api("/subscription");
  return {
    staffLimit,
    plan: {
      plan: plan.name,
      status: subscription?.status === "trial" ? "Trial" : "Active",
      expiryDate: subscription ? new Date(subscription.endsAt).toLocaleDateString("en-CA") : "",
    },
  };
}

export function AuthProvider({ children }) {
  const [user, setUser] = useState(() => {
    try {
      const savedUser = localStorage.getItem(STORAGE_KEY);
      const saved = savedUser ? JSON.parse(savedUser) : null;
      return saved?.role === "staff" && !saved.server ? null : saved;
    } catch {
      return null;
    }
  });

  const [loading, setLoading] = useState(true);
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
        await api("/auth/register", { method: "POST", body: { ...register, phone, email: address } });
        return { success: true, needsCode: true };
      }
      if (register) {
        data = await api("/auth/register/verify", { method: "POST", body: { email: address, code } });
      } else if (role !== "super-admin") {
        // Owners have no password, only the emailed code
        if (!code) {
          await api("/auth/otp/request", { method: "POST", body: { email: address } });
          return { success: true, needsCode: true };
        }
        data = await api("/auth/otp/verify", { method: "POST", body: { email: address, code } });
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
    api("/auth/me")
      .then(async (me) => {
        if (user.role !== "staff" && user.role !== "owner") return;
        const features = (await api("/shop")).features;
        const fresh = user.role === "owner"
          ? { ...user, features, ...(await ownerPlan()) }
          : { ...user, permissions: me.permissions, branchIds: me.branchIds, features };
        localStorage.setItem(STORAGE_KEY, JSON.stringify(fresh));
        setUser(fresh);
      })
      .catch((error) => {
        if (error.status === 401 || error.status === 403) {
          localStorage.removeItem(STORAGE_KEY);
          setUser(null);
        }
      });
  }, [user?.id]);

  // Staff login: the server emails the code and checks it
  const requestStaffCode = (email) =>
    api("/auth/otp/request", { method: "POST", body: { email: email.trim().toLowerCase() } });

  const loginStaff = async ({ email, otp }) => {
    try {
      const data = await api("/auth/otp/verify", { method: "POST", body: { email: email.trim().toLowerCase(), code: otp } });
      const me = await api("/auth/me");
      const { features } = await api("/shop");
      const staffUser = {
        id: data.user.id,
        name: data.user.name,
        email: data.user.email,
        role: "staff",
        server: true,
        permissions: me.permissions,
        branchIds: me.branchIds,
        features,
        shopId: "DEMO-SHOP-001",
      };
      localStorage.setItem(STORAGE_KEY, JSON.stringify(staffUser));
      localStorage.setItem(LAST_ROLE_KEY, "staff");
      setUser(staffUser);
      return { success: true, user: staffUser };
    } catch (error) {
      return { success: false, message: error.message };
    }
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

  // For a lost phone: ends the sessions on every device
  const logoutAll = async () => {
    try {
      const { csrfToken } = await api("/auth/me");
      await api("/auth/logout-all", { method: "POST", csrf: csrfToken });
    } catch (error) {
      return { success: false, message: error.message };
    }
    localStorage.removeItem(STORAGE_KEY);
    setUser(null);
    return { success: true };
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
    loginStaff,
    requestStaffCode,
    logout,
    logoutAll,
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