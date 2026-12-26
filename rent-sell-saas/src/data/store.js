import { useCallback, useSyncExternalStore } from "react";

// Shared browser store. Every page reads and writes data through useStored,
// so this is the one file to change when the backend is added.
const PREFIX = "rentsell:";
const cache = new Map();
const listeners = new Set();

function read(key, initial) {
  if (!cache.has(key)) {
    let value = initial;
    try {
      const saved = localStorage.getItem(key);
      if (saved !== null) value = JSON.parse(saved);
    } catch {
      // Unreadable data: start from the sample records
    }
    cache.set(key, value);
  }
  return cache.get(key);
}

function write(key, value) {
  cache.set(key, value);
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    console.warn(`Could not save ${key}; it will be lost on refresh.`);
  }
  listeners.forEach((notify) => notify());
}

function subscribe(notify) {
  listeners.add(notify);
  return () => listeners.delete(notify);
}

// Reload data when another tab of the app saves it
window.addEventListener("storage", (event) => {
  if (event.key) cache.delete(event.key);
  else cache.clear();
  listeners.forEach((notify) => notify());
});

// These records belong to one shop; everything else is shared by the platform
const SHOP_DATA = new Set([
  "products", "customers", "suppliers", "sales", "rentals", "purchases",
  "expenses", "payments", "staff", "settings", "customerActivities", "alert-state",
]);

// The first shop keeps the original keys, so existing data is not lost.
// Every other shop gets its own copy, named after its id.
export function storageKey(name, baseKey = PREFIX + name) {
  const key = shopKeyFor(name, baseKey);
  // Settings and staff are shared by all branches of a shop
  if (!SHOP_DATA.has(name) || name === "settings" || name === "staff") return key;
  let branch;
  try {
    const user = JSON.parse(localStorage.getItem("rent_sell_user"));
    branch = user?.role === "staff"
      ? user.branchId
      : JSON.parse(localStorage.getItem(`${shopKeyFor("settings")}:activeBranch`));
  } catch {
    branch = "";
  }
  return branch ? `${key}@${branch}` : key;
}

// Key of one branch's list, used when a branch is created
export function branchKey(name, id) {
  const base = name === "products" ? "rent-sell-products-v1" : PREFIX + name;
  return `${shopKeyFor(name, base)}@${id}`;
}

function shopKeyFor(name, baseKey = PREFIX + name) {
  if (!SHOP_DATA.has(name)) return baseKey;
  let shop;
  try {
    shop = JSON.parse(localStorage.getItem("rent_sell_user"))?.shopKey;
  } catch {
    shop = null;
  }
  return shop ? `${PREFIX}${shop}:${name}` : baseKey;
}

// Works like useState, but saved and shared between pages.
// "initial" must be a constant defined outside the component.
export function useStored(name, initial, baseKey) {
  const fullKey = storageKey(name, baseKey);
  const value = useSyncExternalStore(subscribe, () => read(fullKey, initial));

  const setValue = useCallback(
    (next) => {
      const current = read(fullKey, initial);
      write(fullKey, typeof next === "function" ? next(current) : next);
    },
    [fullKey, initial]
  );

  return [value, setValue];
}

// For code outside React components (e.g. the login check)
// Reads the saved value from the browser first, so it is never out of date
export const getStored = (name, initial) => {
  try {
    const saved = localStorage.getItem(storageKey(name));
    if (saved !== null) return JSON.parse(saved);
  } catch {
    // fall through to the cached or sample value
  }
  return read(storageKey(name), initial);
};