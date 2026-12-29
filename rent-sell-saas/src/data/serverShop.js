// Business details from the server, so staff bills do not depend on this browser's settings
import { useEffect, useState } from "react";
import { api } from "../api/client";
import { loadBranches } from "./serverBranch";
import { useAuth } from "../context/AuthContext";
import { defaultSettings } from "./sampleData";

// One request is shared by every bill and WhatsApp button on the screen
let cache = { userId: null, request: null };

function fetchShop(userId) {
  if (cache.userId !== userId) {
    // Staff without rental access are refused the rental settings, so those are optional
    cache = { userId, request: Promise.all([api("/shop"), loadBranches(), api("/rentals/settings").catch(() => null)]) };
    cache.request.catch(() => (cache = { userId: null, request: null }));
  }
  return cache.request;
}

function merge(local, [shop, { branches, branchId }, rental]) {
  const bill = shop.bill ?? {};
  const branch = branches.find((b) => b.id === branchId) ?? {};
  return {
    ...local,
    business: {
      ...defaultSettings.business,
      name: shop.name, address: shop.address, phone: shop.phone, gstin: shop.gstin, owner: shop.name,
      email: bill.email ?? "", city: bill.city ?? "", state: bill.state ?? "", pincode: bill.pincode ?? "",
    },
    invoice: { ...local.invoice, footer: bill.footer ?? defaultSettings.invoice.footer, showGst: bill.showGst ?? true },
    tax: { ...local.tax, taxLabel: bill.taxLabel || defaultSettings.tax.taxLabel },
    branch: { address: branch.address, phone: branch.phone },
    rental: rental
      ? { ...local.rental, lateFee: rental.lateFeePaisePerDay / 100, gracePeriod: rental.graceDays }
      : local.rental,
  };
}

// Staff get the server's details; everyone else keeps the settings passed in
export function useShopSettings(local) {
  const { user } = useAuth();
  const active = !!user?.server && user.role === "staff";
  const [remote, setRemote] = useState(null);
  // The logo saved on the server, for a browser that does not have it yet
  const [logo, setLogo] = useState("");
  const needsLogo = !!user?.server && !local.business?.logo;

  useEffect(() => {
    if (needsLogo) api("/shop/logo").then((saved) => setLogo(saved.logo)).catch(() => {});
  }, [needsLogo, user?.id]);

  useEffect(() => {
    if (active) fetchShop(user.id).then(setRemote).catch(() => {});
  }, [active, user?.id]);

  const withLogo = (settings) => (needsLogo && logo ? { ...settings, business: { ...settings.business, logo } } : settings);
  if (!active) return withLogo(local);
  // Never show another browser's details while the server's are loading
  return withLogo(remote ? merge(local, remote) : { ...local, business: { ...defaultSettings.business, name: "" }, branch: {} });
}