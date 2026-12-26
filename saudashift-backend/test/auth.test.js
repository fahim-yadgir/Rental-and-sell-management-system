import test, { before, after } from "node:test";
import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { getPlatformProxy } from "wrangler";
import { app } from "../src/app.js";
import { createDb } from "../src/db/client.js";
import * as s from "../src/db/schema/index.js";
import { hashPassword } from "../src/utils/crypto.js";

let proxy, env, db;
const mail = [], jobs = [];
const ORIGIN = "http://localhost:5173";
const password = "correct-horse-battery";

before(async () => {
  proxy = await getPlatformProxy({ persist: false, remoteBindings: false });
  for (const file of readdirSync("drizzle").filter((f) => f.endsWith(".sql")).sort()) {
    for (const sql of readFileSync(`drizzle/${file}`, "utf8").split("--> statement-breakpoint")) await proxy.env.DB.prepare(sql).run();
  }
  env = { DB: proxy.env.DB, APP_ENV: "production", FRONTEND_ORIGIN: ORIGIN, AUTH_PEPPER: "p".repeat(40),
    MAILER: async (_env, to, code, purpose) => mail.push({ to, code, purpose }) };
  db = createDb(env.DB);
});
after(() => proxy.dispose());

async function call(path, { body, cookie, csrf, ip = "1.1.1.1" } = {}) {
  const headers = { Origin: ORIGIN, "CF-Connecting-IP": ip, "Content-Type": "application/json" };
  if (cookie) headers.Cookie = cookie;
  if (csrf) headers["X-CSRF-Token"] = csrf;
  const res = await app.request(`/api/v1/auth${path}`, { method: body ? "POST" : "GET", headers, body: body && JSON.stringify(body) },
    env, { waitUntil: (p) => jobs.push(p), passThroughOnException() {} });
  await Promise.all(jobs.splice(0));
  const json = await res.json();
  return { status: res.status, ...json, setCookie: res.headers.get("set-cookie") ?? "" };
}
const cookieOf = (res) => res.setCookie.split(";")[0];
const lastCode = () => mail.at(-1).code;
const wrong = (code) => (code === "000000" ? "111111" : "000000");
const resetLimits = () => db.delete(s.rateLimits);

test("owner registers, verifies, uses CSRF and logs out", async () => {
  const email = "owner@x.com";
  const details = { email, password, name: "Owner", shopName: "Shop A", phone: "9876543210" };
  assert.equal((await call("/register", { body: details })).status, 202);
  assert.equal((await call("/login", { body: { email, password } })).status, 401); // not verified yet
  assert.equal((await call("/register/verify", { body: { email, code: lastCode(), password: "someone-elses-pass" } })).status, 401);
  const done = await call("/register/verify", { body: { email, code: lastCode(), password } });
  assert.equal(done.status, 200);
  assert.match(done.setCookie, /__Host-sid=.*HttpOnly.*Secure/i);
  const cookie = cookieOf(done);
  assert.equal((await call("/me", { cookie })).data.user.role, "owner");
  assert.equal((await call("/logout", { cookie, body: {} })).error.code, "BAD_CSRF");
  assert.equal((await call("/logout", { cookie, csrf: done.data.csrfToken, body: {} })).status, 200);
  assert.equal((await call("/me", { cookie })).status, 401);
});

test("passwords and codes are not stored in plain text", async () => {
  const [user] = await db.select().from(s.users);
  assert.ok(!user.passwordHash.includes(password));
  for (const row of await db.select().from(s.otps)) assert.match(row.codeHash, /^[0-9a-f]{64}$/);
});

test("a code stops working after 5 wrong tries", async () => {
  await resetLimits();
  const email = "owner@x.com";
  await call("/password/forgot", { body: { email } });
  const code = lastCode();
  for (let i = 0; i < 5; i++) await call("/password/reset", { body: { email, code: wrong(code), password } });
  assert.equal((await call("/password/reset", { body: { email, code, password } })).status, 401);
});

test("password reset ends old sessions; a code works once", async () => {
  await resetLimits();
  const email = "owner@x.com";
  const old = cookieOf(await call("/login", { body: { email, password } }));
  await call("/password/forgot", { body: { email } });
  const body = { email, code: lastCode(), password: "a-brand-new-password" };
  assert.equal((await call("/password/reset", { body })).status, 200);
  assert.equal((await call("/password/reset", { body })).status, 401);
  assert.equal((await call("/me", { cookie: old })).status, 401);
});

test("super admin needs password and then code; no email reset", async () => {
  await resetLimits();
  const email = "admin@x.com";
  await db.insert(s.users).values({ email, name: "Admin", role: "super_admin", passwordHash: await hashPassword(password, env.AUTH_PEPPER) });
  const count = mail.length;
  await call("/password/forgot", { body: { email } });
  await call("/otp/request", { body: { email: "nobody@x.com" } });
  assert.equal(mail.length, count);
  await resetLimits();
  const first = await call("/login", { body: { email, password } });
  assert.equal(first.data.otpRequired, true);
  assert.equal(first.setCookie, "");
  const second = await call("/login/verify", { body: { email, code: lastCode() } });
  assert.equal(second.data.user.role, "super_admin");
});

test("only active staff receive codes", async () => {
  await resetLimits();
  const email = "staff@x.com";
  const [shop] = await db.select().from(s.shops);
  const [user] = await db.insert(s.users).values({ email, name: "Staff", role: "staff" }).returning();
  await db.insert(s.staff).values({ shopId: shop.id, userId: user.id });
  await call("/otp/request", { body: { email } });
  const res = await call("/otp/verify", { body: { email, code: lastCode() } });
  assert.equal(res.data.user.role, "staff");
  await db.update(s.staff).set({ status: "inactive" });
  assert.equal((await call("/me", { cookie: cookieOf(res) })).status, 403);
});

test("repeated logins and code requests are limited", async () => {
  await resetLimits();
  const body = { email: "victim@x.com", password: "wrong-password" };
  for (let i = 0; i < 5; i++) assert.equal((await call("/login", { body })).status, 401);
  assert.equal((await call("/login", { body })).status, 429);
  await call("/otp/request", { body: { email: body.email } });
  assert.equal((await call("/otp/request", { body: { email: body.email } })).status, 429);
});

test("unexpected fields are rejected", async () => {
  await resetLimits();
  const res = await call("/register", { body: { email: "z@x.com", password, name: "Zed", shopName: "Zed", phone: "9876543210", role: "super_admin" } });
  assert.equal(res.error.code, "VALIDATION_ERROR");
});
