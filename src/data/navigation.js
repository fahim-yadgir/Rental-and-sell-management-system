import { hasPermission, moduleForPath } from "../utils/permissions";

import {
  LayoutDashboard,
  Package,
  ShoppingCart,
  CalendarDays,
  Truck,
  Users,
  Building2,
  Receipt,
  CreditCard,
  Wallet,
  Bell,
  BarChart3,
  UserCog,
  Settings,
  Store,
  Crown,
  IndianRupee,
  Activity,
  Headset,
  ShieldCheck,
} from "lucide-react";

// ==========================================
// OWNER NAVIGATION
// ==========================================

export const ownerNavigation = [
  {
    title: "MAIN MENU",
    items: [
      {
        label: "Dashboard",
        path: "/dashboard",
        icon: LayoutDashboard,
      },
      {
        label: "Products & Inventory",
        path: "/products",
        icon: Package,
      },
    ],
  },
  {
    title: "OPERATIONS",
    items: [
      {
        label: "Sales",
        path: "/sales",
        icon: ShoppingCart,
      },
      {
        label: "Rentals",
        path: "/rentals",
        icon: CalendarDays,
      },
      {
        label: "Customers & Suppliers",
        path: "/contacts",
        icon: Users,
      },
    ],
  },
  {
    title: "FINANCE",
    items: [
      {
        label: "Purchases & Expenses",
        path: "/spending",
        icon: Wallet,
      },
      {
        label: "Payments",
        path: "/payments",
        icon: IndianRupee,
      },
    ],
  },
  {
    title: "MANAGEMENT",
    items: [
      {
        label: "Alerts & Notifications",
        path: "/alerts",
        icon: Bell,
      },
      {
        label: "Reports & Analytics",
        path: "/reports",
        icon: BarChart3,
      },
      {
        label: "Staff Management",
        path: "/staff",
        icon: UserCog,
        roles: ["owner"],
      },
      {
        label: "Settings",
        path: "/settings",
        icon: Settings,
        roles: ["owner"],
      },
    ],
  },
];

// ==========================================
// STAFF NAVIGATION
// ==========================================

export const staffNavigation = [
  {
    title: "MAIN MENU",
    items: [
      {
        label: "Dashboard",
        path: "/dashboard",
        icon: LayoutDashboard,
      },
      {
        label: "Products & Inventory",
        path: "/products",
        icon: Package,
      },
    ],
  },
  {
    title: "OPERATIONS",
    items: [
      {
        label: "Sales",
        path: "/sales",
        icon: ShoppingCart,
      },
      {
        label: "Rentals",
        path: "/rentals",
        icon: CalendarDays,
      },
      {
        label: "Customers",
        path: "/contacts",
        icon: Users,
      },
      {
        label: "Purchases",
        path: "/purchases",
        icon: Receipt,
      },
    ],
  },
  {
    title: "FINANCE & REPORTS",
    items: [
      {
        label: "Expenses",
        path: "/spending",
        icon: Wallet,
      },
      {
        label: "Payments",
        path: "/payments",
        icon: IndianRupee,
      },
      {
        label: "Reports & Analytics",
        path: "/reports",
        icon: BarChart3,
      },
    ],
  },
  {
    title: "MANAGEMENT",
    items: [
      {
        label: "Notifications",
        path: "/alerts",
        icon: Bell,
      },
    ],
  },
];

// ==========================================
// SUPER ADMIN NAVIGATION
// ==========================================

export const superAdminNavigation = [
  {
    title: "PLATFORM",
    items: [
      {
        label: "Platform Dashboard",
        path: "/super-admin",
        icon: LayoutDashboard,
      },
      {
        label: "Shop Management",
        path: "/shops",
        icon: Store,
      },
      {
        label: "Owner Accounts",
        path: "/owners",
        icon: Users,
      },
    ],
  },
  {
    title: "SUBSCRIPTIONS & REVENUE",
    items: [
      {
        label: "Subscriptions & Plans",
        path: "/subscriptions",
        icon: Crown,
      },
      {
        label: "Platform Revenue",
        path: "/platform-revenue",
        icon: IndianRupee,
      },
      {
        label: "Platform Reports",
        path: "/platform-reports",
        icon: BarChart3,
      },
    ],
  },
  {
    title: "MONITORING",
    items: [
      {
        label: "Activity Monitoring",
        path: "/activity",
        icon: Activity,
      },
      {
        label: "Support & Complaints",
        path: "/support",
        icon: Headset,
      },
      {
        label: "Platform Settings",
        path: "/platform-settings",
        icon: ShieldCheck,
      },
    ],
  },
];

// ==========================================
// NAVIGATION BY USER ROLE
// ==========================================

export function getNavigationByRole(role, user = null) {
  if (role === "super-admin") {
    return superAdminNavigation;
  }

  if (role !== "staff") {
    return ownerNavigation;
  }

  // Staff sees only modules with View permission.
  return staffNavigation
    .map((group) => ({
      ...group,
      items: group.items.filter((item) => {
        const module = moduleForPath(item.path);

        return (
          module &&
          hasPermission(user, module, "view")
        );
      }),
    }))
    .filter((group) => group.items.length > 0);
}