import React from "react";
import { Menu, Bell, Search, ChevronDown } from "lucide-react";

const Topbar = ({ user, onMenuClick }) => {
  return (
    <header className="sticky top-0 z-[100] flex h-[62px] items-center justify-between border-b border-gray-200 bg-white px-[15px] md:h-[70px] md:px-[26px]">
      <div className="flex items-center gap-2 min-[421px]:gap-[18px]">
        <button
          className="flex cursor-pointer items-center justify-center border-0 bg-transparent text-slate-700 md:hidden"
          onClick={onMenuClick}
          aria-label="Open navigation"
        >
          <Menu size={22} />
        </button>

        <div className="flex h-[39px] max-w-[125px] items-center gap-[9px] rounded-[7px] border border-slate-200 bg-slate-50 px-3 text-slate-400 min-[421px]:max-w-[180px] md:w-[300px] md:max-w-none">
          <Search size={17} />
          <input
            type="text"
            placeholder="Search anything..."
            className="w-full border-0 bg-transparent text-[13px] text-slate-700 outline-none placeholder:text-slate-400"
          />
        </div>
      </div>

      <div className="flex items-center gap-2 min-[421px]:gap-[18px]">
        <button className="relative flex size-[38px] cursor-pointer items-center justify-center rounded-lg border border-slate-200 bg-slate-50 text-slate-600" aria-label="Notifications">
          <Bell size={20} />
          <span className="absolute top-[7px] right-[7px] size-[7px] rounded-full bg-red-500"></span>
        </button>

        <div className="flex items-center gap-2.5 border-l border-gray-200 pl-2.5 md:pl-4">
          <div className="flex size-[37px] items-center justify-center rounded-full bg-blue-100 text-sm font-bold text-blue-600">
            {user?.name?.charAt(0)?.toUpperCase() || "U"}
          </div>

          <div className="hidden flex-col gap-[3px] md:flex">
            <strong className="text-xs text-slate-800">{user?.name || "User"}</strong>
            <span className="text-[10px] text-slate-500">
              {user?.role === "super-admin"
                ? "Super Admin"
                : user?.role === "staff"
                ? "Staff"
                : "Owner"}
            </span>
          </div>

          <ChevronDown size={16} className="hidden text-slate-500 md:block" />
        </div>
      </div>
    </header>
  );
};

export default Topbar;