import { useState } from "react";
import { NavLink, useNavigate } from "react-router-dom";
import { CalendarClock, LayoutDashboard, Package, Plus, Receipt, ShoppingCart, UserRound, Users, Wallet } from "lucide-react";
import { useCan } from "../../data/useCan";

const item = "flex flex-1 cursor-pointer flex-col items-center gap-1 border-0 bg-transparent py-2 text-[11px] font-medium no-underline";
const tab = ({ isActive }) => `${item} ${isActive ? "font-bold text-blue-600" : "text-slate-600"}`;

// The buttons the bar can show, most used first
const TABS = [
  { module: "dashboard", to: "/dashboard", label: "Home", icon: LayoutDashboard },
  { module: "customers", to: "/contacts", label: "Customers", icon: Users },
  { module: "sales", to: "/sales", label: "Sales", icon: ShoppingCart },
  { module: "rentals", to: "/rentals", label: "Rentals", icon: CalendarClock },
  { module: "products", to: "/products", label: "Products", icon: Package },
  { module: "purchases", to: "/spending?tab=purchases", label: "Purchases", icon: Wallet },
  { module: "expenses", to: "/spending?tab=expenses", label: "Expenses", icon: Receipt },
];

// Phone-only bar at the bottom of the screen
export default function BottomNav({ onProfile }) {
  const can = useCan();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);

  const actions = [
    can("sales", "create") && { label: "New Sale", path: "/sales", icon: ShoppingCart },
    can("rentals", "create") && { label: "New Rental", path: "/rentals", icon: CalendarClock },
  ].filter(Boolean);

  // Only what this person is allowed to open
  const tabs = TABS.filter((t) => can(t.module)).slice(0, 3);
  const link = ({ to, label, icon: Icon }) => <NavLink key={to} to={to} className={tab}><Icon size={21} />{label}</NavLink>;

  const create = (path) => {
    setOpen(false);
    navigate(path, { state: { create: Date.now() } });
  };

  return (
    <div className="md:hidden print:hidden">
      {open && (
        <div className="fixed inset-0 z-[900] bg-slate-900/30" onClick={() => setOpen(false)}>
          <div className="absolute inset-x-6 bottom-[calc(96px+env(safe-area-inset-bottom))] flex flex-col gap-2">
            {actions.map(({ label, path, icon: Icon }) => (
              <button key={path} type="button" onClick={() => create(path)} className="flex cursor-pointer items-center justify-center gap-2 rounded-xl border-0 bg-white py-3.5 text-sm font-semibold text-slate-800 shadow-lg">
                <Icon size={18} /> {label}
              </button>
            ))}
          </div>
        </div>
      )}

      <nav className="fixed inset-x-0 bottom-0 z-[901] flex items-end border-t border-slate-200 bg-slate-100 pb-[env(safe-area-inset-bottom)]">
        {tabs.slice(0, 2).map(link)}
        {actions.length > 0 && (
        <span className="flex flex-1 justify-center">
            <button type="button" aria-label="Add new" aria-expanded={open} onClick={() => setOpen(!open)} className="-mt-6 mb-2 grid size-14 cursor-pointer place-items-center rounded-full border-4 border-solid border-white bg-blue-600 text-white shadow-lg">
              <Plus size={26} className={`transition-transform ${open ? "rotate-45" : ""}`} />
            </button>
        </span>
        )}
        {tabs.slice(2).map(link)}
        <button type="button" onClick={onProfile} className={`${item} text-slate-600`}><UserRound size={21} />Profile</button>
      </nav>
    </div>
  );
}