// Talks to the SaudaShift backend. The session is a secure cookie set by the server.
const BASE = import.meta.env.VITE_API_URL ?? "http://localhost:8787/api/v1";

export async function api(path, { method = "GET", body, csrf, key } = {}) {
  let res;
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

  const json = await res.json().catch(() => null);
  if (!res.ok || !json?.success) {
    const detail = json?.error?.details?.[0];
    const message = detail ? `${detail.field}: ${detail.message}` : json?.error?.message;
    throw Object.assign(new Error(message ?? "Request failed."), { status: res.status });
  }
  return json.data;
}
