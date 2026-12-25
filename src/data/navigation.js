import {
  MessageCircle,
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
import { staffNavigation } from "../pages/staff-portal/staffNavigation";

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
      { label: "WhatsApp Automation", path: "/whatsapp", icon: MessageCircle, roles: ["owner"] },
      { label: "WhatsApp Wallet", path: "/whatsapp-wallet", icon: Wallet, roles: ["owner"] },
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
      { label: "WhatsApp Management", path: "/whatsapp-admin", icon: MessageCircle },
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

export function getNavigationByRole(role) {
  switch (role) {
    case "super-admin":
      return superAdminNavigation;

    case "staff":
      return staffNavigation;

    case "owner":
    default:
      return ownerNavigation;
  }
}