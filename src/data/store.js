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

// Works like useState, but saved and shared between pages.
// "initial" must be a constant defined outside the component.
export function useStored(name, initial, fullKey = PREFIX + name) {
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