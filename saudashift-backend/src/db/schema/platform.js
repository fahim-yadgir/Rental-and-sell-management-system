import { index, unique } from "drizzle-orm/sqlite-core";
import { at, int, json, num, str, table, notNegative } from "./helpers.js";

export const users = table("users", {
  email: str("email").unique(), name: str("name"), phone: str("phone").default(""),
  passwordHash: str("password_hash").default(""), // empty for staff (OTP only)
  role: str("role"), status: str("status").default("active"),
});
export const sessions = table("sessions", {
  userId: str("user_id").references(() => users.id, { onDelete: "cascade" }),
  tokenHash: str("token_hash").unique(), csrfHash: str("csrf_hash"),
  expiresAt: int("expires_at"), revokedAt: at("revoked_at"),
});
export const otps = table("otps", {
  email: str("email"), purpose: str("purpose"), codeHash: str("code_hash"),
  attempts: num("attempts"), expiresAt: int("expires_at"), consumedAt: at("consumed_at"),
}, (t) => [index("otps_lookup_idx").on(t.email, t.purpose)]);
export const rateLimits = table("rate_limits", {
  key: str("key"), windowStart: int("window_start"), count: num("count"),
}, (t) => [unique().on(t.key, t.windowStart)]);
export const plans = table("plans", {
  name: str("name").unique(), pricePaise: num("price_paise"), cycle: str("cycle").default("monthly"),
  staffLimit: num("staff_limit"), branchLimit: num("branch_limit"),
  features: json("features"), active: num("active"),
}, (t) => [notNegative("plans_price_ck", t.pricePaise)]);
export const shops = table("shops", {
  ownerUserId: str("owner_user_id").references(() => users.id), name: str("name"),
  status: str("status").default("active"), gstin: str("gstin").default(""),
  address: str("address").default(""), phone: str("phone").default(""),
  staffLimit: at("staff_limit"), // overrides the plan when set
  settings: json("settings"),
}, (t) => [index("shops_owner_idx").on(t.ownerUserId)]);
export const platformSettings = table("platform_settings", { key: str("key").unique(), value: json("value") });
export const webhookEvents = table("webhook_events", {
  provider: str("provider"), eventId: str("event_id"), processedAt: at("processed_at"),
}, (t) => [unique().on(t.provider, t.eventId)]);
export const idempotencyKeys = table("idempotency_keys", {
  userId: str("user_id").references(() => users.id), key: str("key"),
  requestHash: str("request_hash"), response: json("response"),
}, (t) => [unique().on(t.userId, t.key)]);
