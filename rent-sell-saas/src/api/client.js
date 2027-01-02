// Talks to the SaudaShift backend. The session is a secure cookie set by the server.
const BASE = import.meta.env.VITE_API_URL ?? "http://localhost:8787/api/v1";

const listeners = new Set();
export const onDataChange = (listener) => listeners.add(listener);
const changed = () => listeners.forEach((listener) => listener());

let pending = 0;
const busyListeners = new Set();
const track = (step) => { pending += step; busyListeners.forEach((listener) => listener(pending > 0)); };
export const onBusy = (listener) => {
  busyListeners.add(listener);
  listener(pending > 0);
  return () => busyListeners.delete(listener);
};

export async function api(...args) {
  track(1);
  try {
    return await request(...args);
  } finally {
    track(-1);
  }
}

async function request(path, { method = "GET", body, csrf, key } = {}) {
  let res;
  // Saving, deleting, signing in or out makes saved lists out of date
  if (method !== "GET") changed();
  try {
    res = await fetch(BASE + path, {
      method,
      credentials: "include",
      headers: {
        ...(body && { "Content-Type": "application/json" }),
        ...(csrf && { "X-CSRF-Token": csrf }),
        ...(key && { "Idempotency-Key": key }),
      },
      body: body && JSON.stringify(body),
    });
  } catch {
    throw new Error("Cannot reach the server. Is the backend running?");
  }

  // Again after the save, for lists read while it was running
  if (method !== "GET") changed();

  const json = await res.json().catch(() => null);
  if (!res.ok || !json?.success) {
    const detail = json?.error?.details?.[0];
    const message = detail ? `${detail.field}: ${detail.message}` : json?.error?.message;
    throw Object.assign(new Error(message ?? "Request failed."), { status: res.status });
  }
  return json.data;
}