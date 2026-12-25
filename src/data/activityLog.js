// Platform activity log, shown on Super Admin > Activity Monitoring.
// Saved in this browser only; the backend should record this later.
const KEY = "rentsell:platformActivity";

export function logActivity({ user, email, role, shop = "Platform", module = "Authentication", action, status = "Success" }) {
  try {
    const list = JSON.parse(localStorage.getItem(KEY)) ?? [];
    const now = new Date();
    list.unshift({
      id: `ACT-${now.getTime()}`,
      user: user || email,
      email,
      role,
      shop,
      module,
      action,
      status,
      date: now.toLocaleDateString("en-CA"),
      time: now.toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit" }),
    });
    localStorage.setItem(KEY, JSON.stringify(list.slice(0, 500)));
    // Lets the app's store reload the list
    window.dispatchEvent(new StorageEvent("storage", { key: KEY }));
  } catch {
    // Logging must never block sign in
  }
}