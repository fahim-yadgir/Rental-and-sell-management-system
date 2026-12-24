import { LayoutDashboard, Package, ShoppingCart, CalendarDays, Bell } from "lucide-react";

// The Staff sidebar. Edit this file to change what staff see in the menu.
export const staffNavigation = [
  {
    title: "MAIN MENU",
    items: [
      { label: "Dashboard", path: "/dashboard", icon: LayoutDashboard },
      { label: "Products & Inventory", path: "/products", icon: Package },
    ],
  },
  {
    title: "OPERATIONS",
    items: [
      { label: "Sales", path: "/sales", icon: ShoppingCart },
      { label: "Rentals", path: "/rentals", icon: CalendarDays },
    ],
  },
  {
    title: "MANAGEMENT",
    items: [{ label: "Alerts & Notifications", path: "/alerts", icon: Bell }],
  },
];