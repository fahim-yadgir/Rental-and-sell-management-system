import { useState } from "react";
import { NavLink, useNavigate } from "react-router-dom";
import { CalendarClock, LayoutDashboard, Plus, ShoppingCart, UserRound, Users } from "lucide-react";
import { useCan } from "../../data/useCan";

const item = "flex flex-1 cursor-pointer flex-col items-center gap-1 border-0 bg-transparent py-2 text-[11px] font-medium no-underline";
const tab = ({ isActive }) => `${item} ${isActive ? "font-bold text-blue-600" : "text-slate-600"}`;

// Phone-only bar at the bottom of the screen
export default function BottomNav({ onProfile }) {
  const can = useCan();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);

  const actions = [
    can("sales", "create") && { label: "New Sale", path: "/sales", icon: ShoppingCart },
    can("rentals", "create") && { label: "New Rental", path: "/rentals", icon: CalendarClock },
  ].filter(Boolean);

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
        <NavLink to="/dashboard" className={tab}><LayoutDashboard size={21} />Home</NavLink>
        {can("customers") ? <NavLink to="/customers" className={tab}><Users size={21} />Customers</NavLink> : <span className="flex-1" />}
        <span className="flex flex-1 justify-center">
          {actions.length > 0 && (
            <button type="button" aria-label="Add new" aria-expanded={open} onClick={() => setOpen(!open)} className="-mt-6 mb-2 grid size-14 cursor-pointer place-items-center rounded-full border-4 border-solid border-white bg-blue-600 text-white shadow-lg">
              <Plus size={26} className={`transition-transform ${open ? "rotate-45" : ""}`} />
            </button>
          )}
        </span>
        {can("sales") ? <NavLink to="/sales" className={tab}><ShoppingCart size={21} />Sales</NavLink> : <span className="flex-1" />}
        <button type="button" onClick={onProfile} className={`${item} text-slate-600`}><UserRound size={21} />Profile</button>
      </nav>
    </div>
  );
}