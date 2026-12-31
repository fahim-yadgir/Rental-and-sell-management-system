import LegalLinks from "../ui/LegalLinks";
import React from "react";
import { NavLink, useNavigate } from "react-router-dom";
import {
  LayoutDashboard,
  Package,
  ShoppingCart,
  CalendarDays,
  ShoppingBag,
  Users,
  Truck,
  Receipt,
  Wallet,
  CreditCard,
  Bell,
  BarChart3,
  UserCog,
  Settings,
  Store,
  Crown,
  Activity,
  Headphones,
  IndianRupee,
  FileBarChart,
  ShieldCheck,
  CircleHelp,
  ChevronDown,
  Boxes,
  LogOut,
} from "lucide-react";

import { useAuth } from "../../context/AuthContext";
import { useStored } from "../../data/store";
import { initialSubscriptions } from "../../data/plans";
import { useCan } from "../../data/useCan";
import { getSubscription, moduleForPath, planHasExtras } from "../../utils/permissions";
import { getNavigationByRole } from "../../data/navigation";

const iconMap = {
  LayoutDashboard,
  Package,
  ShoppingCart,
  CalendarDays,
  ShoppingBag,
  Users,
  Truck,
  Receipt,
  Wallet,
  CreditCard,
  Bell,
  BarChart3,
  UserCog,
  Settings,
  Store,
  Crown,
  Activity,
  Headphones,
  IndianRupee,
  FileBarChart,
  ShieldCheck,
  CircleHelp,
  Boxes,
};

const Sidebar = ({ user, isOpen, onClose }) => {
  const role = user?.role || "owner";

  const { logout, logoutAll } = useAuth();
  const navigate = useNavigate();

  const handleLogout = () => {
    onClose?.();
    logout();
    navigate(role === "staff" ? "/staff-login" : "/login", { replace: true });
  };

  const can = useCan();
  const navigation =
    role === "staff"
      ? getNavigationByRole(role)
          .map((group) => ({ ...group, items: group.items.filter((item) => can(moduleForPath(item.path))) }))
          .filter((group) => group.items.length)
      : getNavigationByRole(role);

  useStored("subscriptions", initialSubscriptions); // redraw when the plan changes
  const subscription = getSubscription();
  const menu = planHasExtras()
    ? navigation
    : navigation.map((group) => ({
        ...group,
        items: group.items?.filter((item) => item.path !== "/alerts"),
      }));

  return (
    <>
      {isOpen && (
        <div
          className="fixed inset-0 z-[999] bg-slate-900/40 md:hidden"
          onClick={onClose}
        />
      )}

      <aside
        className={`fixed top-0 left-0 z-[1000] flex h-screen w-[250px] flex-col border-r border-gray-200 bg-slate-50 text-slate-700 transition-transform duration-[250ms] ease-in-out md:translate-x-0 ${
          isOpen ? "translate-x-0" : "-translate-x-full"
        }`}
      >
        <div className="flex h-[76px] shrink-0 items-center gap-3 border-b border-gray-200 px-5">
          <div className="flex size-10 items-center justify-center rounded-[10px] bg-[#e8eefc] text-blue-600">
            <Boxes size={23} />
          </div>

          <div>
            <h2 className="text-[19px] font-bold text-slate-800">RentSell</h2>
            <span className="text-[11px] text-slate-500">Management Platform</span>
          </div>
        </div>

        <div className="flex items-center gap-[11px] border-b border-gray-200 px-4 py-[18px]">
          <div className="flex size-[38px] items-center justify-center rounded-full bg-blue-100 font-bold text-blue-600">
            {user?.name?.charAt(0)?.toUpperCase() || "U"}
          </div>

          <div className="flex min-w-0 flex-col">
            <strong className="text-[13px] text-slate-800">{user?.name || "User"}</strong>
            <span className="mt-[3px] text-[11px] text-slate-500">
              {role === "super-admin"
                ? "Super Admin"
                : role === "staff"
                ? "Staff"
                : "Shop Owner"}
            </span>
          </div>
        </div>

        {role === "owner" && (
          <NavLink
            to="/settings?section=subscription"
            onClick={onClose}
            className="mx-3 mt-3 flex items-center gap-2.5 rounded-[7px] border border-blue-200 bg-blue-50 px-3 py-2 no-underline"
          >
            <Crown size={17} className="shrink-0 text-blue-600" />
            <span className="flex min-w-0 flex-col">
              <strong className="text-xs text-slate-800">{subscription?.plan ?? "Basic"} plan</strong>
              <span className="text-[10px] text-slate-500">
                {subscription?.status === "Trial" ? "Free trial" : subscription ? "Current plan" : "No active subscription"}
                {subscription?.expiryDate && ` · till ${subscription.expiryDate}`}
              </span>
            </span>
          </NavLink>
        )}

        <nav className="flex-1 overflow-y-auto px-3 py-3.5">
          {menu.map((group, groupIndex) => (
            <div className="mb-5" key={group.title || groupIndex}>
              {group.title && (
                <p className="mb-[9px] ml-2.5 text-[10px] font-bold tracking-[1px] text-slate-400">
                  {group.title}
                </p>
              )}

              {group.items?.map((item) => {
                const Icon =
                  typeof item.icon === "string"
                    ? iconMap[item.icon]
                    : item.icon;

                return (
                  <NavLink
                    key={item.path}
                    to={item.path}
                    onClick={onClose}
                    className={({ isActive }) =>
                      `mb-1 flex items-center gap-3 rounded-[7px] px-3 py-[11px] text-[13px] font-medium no-underline transition-colors duration-200 ${
                        isActive
                          ? "bg-blue-600 text-white"
                          : "text-slate-600 hover:bg-[#eaf0f8] hover:text-blue-600"
                      }`
                    }
                  >
                    {Icon ? (
                      <Icon size={19} strokeWidth={1.8} />
                    ) : (
                      <CircleHelp size={19} />
                    )}

                    <span>{item.label}</span>
                  </NavLink>
                );
              })}
            </div>
          ))}
        </nav>

        <div className="border-t border-gray-200 p-3">
          <button
            type="button"
            onClick={handleLogout}
            className="flex w-full cursor-pointer items-center gap-3 rounded-[7px] border-0 bg-transparent px-3 py-[11px] text-[13px] font-medium text-red-600 transition-colors duration-200 hover:bg-red-50"
          >
            <LogOut size={19} strokeWidth={1.8} />
            <span>Log out</span>
          </button>
          <div className="flex flex-wrap items-center justify-between gap-x-2 [&>p]:m-0">
          <button
            type="button"
            onClick={async () => {
              if (!window.confirm("Sign out on every phone and computer?")) return;
              const result = await logoutAll();
              if (!result.success) window.alert(result.message);
            }}
            className="cursor-pointer border-0 bg-transparent px-3 py-1 text-[11px] text-slate-500 hover:text-red-600"
          >
            Log out all devices
          </button>
          <LegalLinks />
          </div>
        </div>

        <div className="flex flex-col gap-1 border-t border-gray-200 p-4 text-xs text-slate-500">
          <span>RentSell SaaS</span>
          <small className="text-[10px] text-slate-400">Version 1.0.0</small>
        </div>
      </aside>
    </>
  );
};

export default Sidebar;