// DEMO one-time codes. The code is made and checked in the browser, so this is
// NOT security. The backend must create, email and verify the code instead.
let pending = null;

export const isGmail = (email) => /^[^\s@]+@gmail\.com$/i.test(email.trim());

export function sendOtp(email) {
  const code = String(crypto.getRandomValues(new Uint32Array(1))[0] % 1000000).padStart(6, "0");
  pending = { email: email.trim().toLowerCase(), code, expires: Date.now() + 5 * 60000, tries: 0 };
  return code;
}

export function verifyOtp(email, code) {
  if (!pending || pending.email !== email.trim().toLowerCase() || Date.now() > pending.expires) return false;
  pending.tries += 1;
  const ok = pending.tries <= 5 && pending.code === code;
  if (ok) pending = null;
  return ok;
}