// Frontend-only staff password check. Passwords are stored as a hash, never as
// plain text. This is still NOT real security: replace with backend login later.
export async function hashPassword(password) {
  const text = `rentsell-staff:${password}`;
  if (globalThis.crypto?.subtle) {
    const bytes = await globalThis.crypto.subtle.digest("SHA-256", new TextEncoder().encode(text));
    return Array.from(new Uint8Array(bytes), (b) => b.toString(16).padStart(2, "0")).join("");
  }
  // Fallback for pages not opened over https or localhost
  let hash = 5381;
  for (const char of text) hash = ((hash << 5) + hash + char.charCodeAt(0)) >>> 0;
  return `weak-${hash.toString(16)}`;
}