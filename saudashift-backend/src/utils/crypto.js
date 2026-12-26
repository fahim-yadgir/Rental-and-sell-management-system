const enc = new TextEncoder();
const hex = (buffer) => [...new Uint8Array(buffer)].map((b) => b.toString(16).padStart(2, "0")).join("");
const bytes = (text) => new Uint8Array(text.match(/../g).map((h) => parseInt(h, 16)));
const ITERATIONS = 100_000; // Workers' PBKDF2 maximum

export const randomToken = (size = 32) => hex(crypto.getRandomValues(new Uint8Array(size)));
export const sha256 = async (text) => hex(await crypto.subtle.digest("SHA-256", enc.encode(text)));

export async function hmac(secret, text) {
  const key = await crypto.subtle.importKey("raw", enc.encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  return hex(await crypto.subtle.sign("HMAC", key, enc.encode(text)));
}

// Uniform 6-digit code (values that would bias the result are redrawn)
export function otpCode() {
  const [n] = crypto.getRandomValues(new Uint32Array(1));
  return n >= 4_294_000_000 ? otpCode() : String(n % 1_000_000).padStart(6, "0");
}

export function safeEqual(a, b) {
  let diff = a.length ^ b.length;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i % b.length || 0);
  return diff === 0;
}

async function derive(password, pepper, salt) {
  const key = await crypto.subtle.importKey("raw", enc.encode(await hmac(pepper, password)), "PBKDF2", false, ["deriveBits"]);
  return hex(await crypto.subtle.deriveBits({ name: "PBKDF2", hash: "SHA-256", salt, iterations: ITERATIONS }, key, 256));
}

export async function hashPassword(password, pepper) {
  const salt = crypto.getRandomValues(new Uint8Array(16));
  return `${hex(salt)}:${await derive(password, pepper, salt)}`;
}

export async function verifyPassword(password, pepper, stored) {
  const [salt, hash] = (stored || "").split(":");
  // Unknown users still cost one derivation, so timing does not reveal them
  const result = await derive(password, pepper, salt ? bytes(salt) : new Uint8Array(16));
  return !!hash && safeEqual(result, hash);
}
