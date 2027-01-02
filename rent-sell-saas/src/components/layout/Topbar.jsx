import { useCan } from "../../data/useCan";
import ServerBranchPicker from "../ui/ServerBranchPicker";
import BranchSwitcher from "../ui/BranchSwitcher";
import { getBranches, activeBranch } from "../../data/branches";
import { planHasExtras } from "../../utils/permissions";
import { useState } from "react";
import { useLocation, useNavigate, useSearchParams } from "react-router-dom";
import { Menu, Bell, Search, ChevronDown } from "lucide-react";

import { useAuth } from "../../context/AuthContext";
import { useStored } from "../../data/store";
import { initialProducts, initialCustomers, initialSales, initialRentals } from "../../data/sampleData";
import { useAlerts } from "../../data/shop";
import { useServerSearch } from "../../data/serverSearch";

const rowClass =
  "block w-full cursor-pointer border-0 bg-transparent px-3 py-2 text-left text-xs text-slate-700 hover:bg-slate-100";

// Search and alerts use shop data, so only owners and staff see them
// Two-page switch in the top bar, in place of the search box
const topTabs = { "/contacts": ["customers", "suppliers"], "/spending": ["purchases", "expenses"] };

function TopTabs({ ids }) {
  const [params, setParams] = useSearchParams();
  const active = params.get("tab") === ids[1] ? ids[1] : ids[0];
  return (
    <div role="tablist" className="order-first flex min-w-0 gap-1 rounded-lg bg-slate-100 p-1 max-md:order-none">
      {ids.map((id) => (
        <button key={id} type="button" role="tab" aria-selected={active === id} onClick={() => setParams({ tab: id }, { replace: true })}
          className={`cursor-pointer rounded-md border-0 px-2.5 py-1.5 text-[13px] font-semibold capitalize md:px-5 ${active === id ? "bg-blue-600 text-white" : "bg-transparent text-slate-600"}`}>
          {id}
        </button>
      ))}
    </div>
  );
}

function ShopTools({ title, hideSearch }) {
  const can = useCan();
  const navigate = useNavigate();
  const [query, setQuery] = useState("");
  const [localProducts] = useStored("products", initialProducts, "rent-sell-products-v1");
  const [localCustomers] = useStored("customers", initialCustomers);
  const [localSales] = useStored("sales", initialSales);
  const [localRentals] = useStored("rentals", initialRentals);
  // Signed-in users search their backend records, loaded when they start typing
  const server = useServerSearch(!!query.trim());
  const { products, customers, sales, rentals } = server.active
    ? server
    : { products: localProducts, customers: localCustomers, sales: localSales, rentals: localRentals };
  const [alerts] = useAlerts();
  const unread = alerts.filter((a) => !a.read).length;

  const text = query.trim().toLowerCase();
  const results = !text
    ? []
    : [
        ...products.map((p) => ({ key: p.id, label: p.name, info: `Product, ${p.code}`, to: "/products" })),
        ...customers.map((c) => ({ key: c.id, label: c.name, info: `Customer, ${c.phone}`, to: "/contacts?tab=customers" })),
        ...sales.map((s) => ({ key: s.id, label: s.id, info: `Sale, ${s.customer}`, to: "/sales" })),
        ...rentals.map((r) => ({ key: r.id, label: r.id, info: `Rental, ${r.customer}`, to: "/rentals" })),
      ]
        .filter((r) => `${r.label} ${r.info}`.toLowerCase().includes(text))
        .slice(0, 8);

  const open = (to) => {
    setQuery("");
    navigate(to);
  };

  return (
    <>
      {title && <h1 className="m-0 min-w-0 truncate text-sm font-bold text-slate-800 md:text-xl">{title}</h1>}
      <div className={title || hideSearch ? "hidden" : "relative"} onKeyDown={(e) => e.key === "Escape" && setQuery("")}>
        <div className="flex h-[39px] max-w-[125px] items-center gap-[9px] rounded-[7px] border border-slate-200 bg-slate-50 px-3 text-slate-400 min-[421px]:max-w-[180px] md:w-[300px] md:max-w-none">
          <Search size={17} />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search anything..."
            className="w-full min-w-0 border-0 bg-transparent text-[13px] text-slate-700 outline-none placeholder:text-slate-400"
          />
        </div>

        {text && (
          <div className="absolute top-[44px] left-0 w-[260px] max-w-[calc(100vw-96px)] rounded-lg border border-slate-200 bg-white py-1 shadow-lg md:w-[300px]">
            {results.map((r) => (
              <button key={r.key} type="button" className={rowClass} onClick={() => open(r.to)}>
                <strong className="block">{r.label}</strong>
                <span className="text-slate-400">{r.info}</span>
              </button>
            ))}
            {!results.length && <p className="px-3 py-2 text-xs text-slate-400">{server.loading ? "Searching…" : "No matches found."}</p>}
          </div>
        )}
      </div>

      {planHasExtras() && can("notifications") && (
<button
        type="button"
        onClick={() => navigate("/alerts")}
        aria-label={`Notifications, ${unread} unread`}
        className="relative ml-auto flex size-[38px] shrink-0 cursor-pointer items-center justify-center rounded-lg border border-slate-200 bg-slate-50 text-slate-600"
      >
        <Bell size={20} />
        {unread > 0 && (
          <span className="absolute -top-1.5 -right-1.5 min-w-4 rounded-full bg-red-500 px-1 text-[10px] leading-4 text-white">
            {unread}
          </span>
        )}
      </button>
)}
    </>
  );
}

export default function Topbar({ user, onMenuClick }) {
  const navigate = useNavigate();
  // The owner sees the page name here on Products, in place of the search box
  const { pathname } = useLocation();
  const title = pathname === "/alerts" ? "Alerts & Notifications" : user?.role !== "super-admin" ? { "/products": "Products & Inventory", "/sales": "Sales", "/rentals": "Rentals", "/payments": "Payments", "/reports": "Reports & Analytics", "/staff": "Staff Management", "/help": "Support", "/settings": "Settings", "/dashboard": "Dashboard" }[pathname] ?? "" : "";
  const { logout, user: sessionUser } = useAuth();
  const [menuOpen, setMenuOpen] = useState(false);
  const roleName = user?.role === "super-admin" ? "Super Admin" : user?.role === "staff" ? "Staff" : "Owner";

  const go = (to) => {
    setMenuOpen(false);
    navigate(to);
  };

  return (
    <header className="sticky top-0 z-[100] flex h-[62px] items-center gap-2 border-b border-gray-200 bg-white px-[15px] min-[421px]:gap-[18px] md:h-[70px] md:px-[26px]">
      <button
        className="flex cursor-pointer items-center justify-center border-0 bg-transparent text-slate-700 md:hidden"
        onClick={onMenuClick}
        aria-label="Open navigation"
      >
        <Menu size={22} />
      </button>

      {user?.role !== "super-admin" && <ShopTools title={title} hideSearch={!!topTabs[pathname]} />}
      {(title || pathname === "/spending") && <ServerBranchPicker compact />}
      {topTabs[pathname] && <TopTabs ids={topTabs[pathname]} />}

      <div
        className="relative ml-auto border-l border-gray-200 pl-2.5 md:pl-4"
        onBlur={(e) => !e.currentTarget.contains(e.relatedTarget) && setMenuOpen(false)}
      >
        <button
          type="button"
          onClick={() => setMenuOpen((value) => !value)}
          aria-expanded={menuOpen}
          className="flex cursor-pointer items-center gap-2.5 border-0 bg-transparent p-0 text-left"
        >
          <span className="flex size-[37px] items-center justify-center rounded-full bg-blue-100 text-sm font-bold text-blue-600">
            {user?.name?.charAt(0)?.toUpperCase() || "U"}
          </span>
          <span className="hidden flex-col gap-[3px] md:flex">
            <strong className="text-xs text-slate-800">{user?.name || "User"}</strong>
            <span className="text-[10px] text-slate-500">
              {roleName}
              {user?.role === "owner" && !sessionUser?.server && ` · ${getBranches().find((b) => b.id === activeBranch())?.name ?? ""}`}
            </span>
          </span>
          <ChevronDown size={16} className="hidden text-slate-500 md:block" />
        </button>

        {menuOpen && (
          <div className="absolute top-[46px] right-0 w-44 rounded-lg border border-slate-200 bg-white py-1 shadow-lg">
            <p className="truncate px-3 py-2 text-[11px] text-slate-400">{user?.email}</p>
            {user?.role === "owner" && !sessionUser?.server && <BranchSwitcher />}
            {user?.role === "owner" && (
              <button type="button" className={rowClass} onClick={() => go("/settings")}>
                Settings
              </button>
            )}
            <button
              type="button"
              className={`${rowClass} text-red-600`}
              onClick={() => {
                logout();
                go(sessionUser?.role === "staff" ? "/staff-login" : "/login");
              }}
            >
              Log out
            </button>
          </div>
        )}
      </div>
    </header>
  );
}