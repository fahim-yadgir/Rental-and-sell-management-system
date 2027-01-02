import ServerBranchPicker from "../components/ui/ServerBranchPicker";
import { useLocation } from "react-router-dom";
import { Suspense } from "react";
import { useState } from "react";
import { Outlet } from "react-router-dom";

import Sidebar from "../components/layout/Sidebar";
import Topbar from "../components/layout/Topbar";
import BottomNav from "../components/layout/BottomNav";
import { useAuth } from "../context/AuthContext";

export default function AdminLayout() {
  const { pathname } = useLocation();
  const { user } = useAuth();
  const [sidebarOpen, setSidebarOpen] = useState(false);

  const closeSidebar = () => setSidebarOpen(false);

  return (
    <div className="min-h-screen bg-slate-50">
      <Sidebar
        user={user}
        isOpen={sidebarOpen}
        onClose={closeSidebar}
      />

      <div className="flex min-h-screen min-w-0 flex-col md:ml-[250px]">
        <Topbar
          user={user}
          onMenuClick={() => setSidebarOpen((prev) => !prev)}
        />

        <main className={`min-w-0 flex-1 p-4 pb-[calc(96px+env(safe-area-inset-bottom))] md:p-6 ${["/products", "/sales", "/rentals", "/spending", "/payments", "/alerts", "/reports", "/staff", "/help", "/settings", "/dashboard"].includes(pathname) && user?.role !== "super-admin" ? "!pt-3 md:!pt-4" : ""}`}>
          {(["/products", "/sales", "/rentals", "/spending", "/payments", "/alerts", "/reports", "/staff", "/help", "/settings", "/dashboard"].includes(pathname) || (pathname === "/dashboard" && user?.role === "staff")) && !(["/products", "/sales", "/rentals", "/spending", "/payments", "/alerts", "/reports", "/staff", "/help", "/settings", "/dashboard"].includes(pathname) && user?.role !== "super-admin") && <ServerBranchPicker />}
          <Suspense fallback={<p className="p-4 text-sm text-slate-500">Loading…</p>}>
            <Outlet />
          </Suspense>
        </main>
      </div>

      {user?.role !== "super-admin" && <BottomNav onProfile={() => setSidebarOpen(true)} />}
    </div>
  );
}