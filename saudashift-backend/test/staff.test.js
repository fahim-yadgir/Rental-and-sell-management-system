import test, { before, after } from "node:test";
import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { Hono } from "hono";
import { eq } from "drizzle-orm";
import { getPlatformProxy } from "wrangler";
import { app } from "../src/app.js";
import { createDb } from "../src/db/client.js";
import * as s from "../src/db/schema/index.js";
import { onError } from "../src/middleware/errors.js";
import { requirePermission } from "../src/middleware/permissions.js";
import { authRepository } from "../src/repositories/authRepository.js";
import { hmac, sha256 } from "../src/utils/crypto.js";

let proxy, env, db, A, B, member, staffLogin;
const ORIGIN = "http://localhost:5173";
const mail = [], jobs = [];

async function call(who, method, path, body) {
  const headers = { Origin: ORIGIN, "Content-Type": "application/json" };
  if (who) Object.assign(headers, { Cookie: who.cookie, "X-CSRF-Token": who.csrf });
  const res = await app.request(`/api/v1${path}`, { method, headers, body: body && JSON.stringify(body) }, env,
    { waitUntil: (p) => jobs.push(p), passThroughOnException() {} });
  await Promise.all(jobs.splice(0));
  return { status: res.status, ...(await res.json()), cookie: res.headers.get("set-cookie")?.split(";")[0] };
}

async function owner(tag) {
  const ids = await authRepository(db).createOwner({ name: tag, email: `${tag}@x.com`, phone: "9876543210", passwordHash: "", shopName: tag, status: "active" });
  const token = crypto.randomUUID();
  const csrf = await hmac(env.AUTH_PEPPER, `csrf:${token}`);
  await db.insert(s.sessions).values({ userId: ids.userId, tokenHash: await sha256(token), csrfHash: await sha256(csrf), expiresAt: Date.now() + 60_000 });
  const who = { ...ids, cookie: `__Host-sid=${token}`, csrf };
  who.branch = (await call(who, "GET", "/branches")).data[0].id;
  return who;
}

async function signInStaff(email) {
  await db.delete(s.rateLimits);
  await call(null, "POST", "/auth/otp/request", { email });
  const res = await call(null, "POST", "/auth/otp/verify", { email, code: mail.at(-1) });
  return { cookie: res.cookie, csrf: res.data.csrfToken };
}

before(async () => {
  proxy = await getPlatformProxy({ persist: false, remoteBindings: false });
  for (const file of readdirSync("drizzle").filter((f) => f.endsWith(".sql")).sort()) {
    for (const sql of readFileSync(`drizzle/${file}`, "utf8").split("--> statement-breakpoint")) await proxy.env.DB.prepare(sql).run();
  }
  env = { DB: proxy.env.DB, APP_ENV: "production", FRONTEND_ORIGIN: ORIGIN, AUTH_PEPPER: "p".repeat(40),
    MAILER: async (_env, _to, code) => mail.push(code) };
  db = createDb(env.DB);
  A = await owner("a");
  B = await owner("b");
});
after(() => proxy.dispose());

const person = (email, branch) => ({ name: "Ravi", email, phone: "9876543210", branchIds: [branch], permissions: { sales: { view: true } } });

test("owner adds staff, who signs in with a code and sees their permissions", async () => {
  const made = await call(A, "POST", "/staff", person("ravi@x.com", A.branch));
  assert.equal(made.status, 201);
  member = made.data;
  staffLogin = await signInStaff("ravi@x.com");
  const me = (await call(staffLogin, "GET", "/auth/me")).data;
  assert.deepEqual(me.branchIds, [A.branch]);
  assert.equal(me.permissions.sales.view, true);
});

test("another shop cannot see, change, remove or borrow", async () => {
  assert.deepEqual((await call(B, "GET", "/staff")).data, []);
  assert.equal((await call(B, "PATCH", `/staff/${member.id}`, { name: "Hacked" })).status, 404);
  assert.equal((await call(B, "DELETE", `/staff/${member.id}`)).status, 404);
  assert.equal((await call(B, "POST", "/staff", person("new@x.com", A.branch))).error.code, "BAD_BRANCH");
  assert.equal((await call(B, "POST", "/staff", person("ravi@x.com", B.branch))).status, 409);
});

test("staff cannot manage staff or give themselves access", async () => {
  assert.equal((await call(staffLogin, "GET", "/staff")).status, 403);
  assert.equal((await call(staffLogin, "PATCH", `/staff/${member.id}`, { permissions: { reports: { view: true } } })).status, 403);
  assert.equal((await call(A, "PATCH", `/staff/${member.id}`, { permissions: { admin: { view: true } } })).status, 400);
});

test("permission changes apply at once", async () => {
  await call(A, "PATCH", `/staff/${member.id}`, { permissions: { sales: { create: true } } });
  const me = (await call(staffLogin, "GET", "/auth/me")).data;
  assert.deepEqual(me.permissions, { sales: { create: true } });
});

test("requirePermission allows only what is ticked", async () => {
  const check = async (role, permissions) => {
    const t = new Hono();
    t.onError(onError);
    t.use(async (c, next) => { c.set("user", { role }); c.set("tenant", { permissions }); await next(); });
    t.get("/", requirePermission("sales", "create"), (c) => c.text("ok"));
    return (await t.request("/")).status;
  };
  assert.equal(await check("owner"), 200);
  assert.equal(await check("staff", { sales: { create: true } }), 200);
  assert.equal(await check("staff", { sales: { view: true } }), 403);
  assert.equal(await check("super_admin"), 403);
});

test("the staff limit applies, and deactivating ends the session", async () => {
  await db.update(s.shops).set({ staffLimit: 1 }).where(eq(s.shops.id, A.shopId));
  assert.equal((await call(A, "POST", "/staff", person("two@x.com", A.branch))).error.code, "STAFF_LIMIT");
  assert.equal((await call(A, "DELETE", `/staff/${member.id}`)).data.status, "inactive");
  assert.equal((await call(staffLogin, "GET", "/auth/me")).status, 401);
  assert.equal((await call(A, "POST", "/staff", person("two@x.com", A.branch))).status, 201);
  assert.equal((await call(A, "PATCH", `/staff/${member.id}`, { status: "active" })).error.code, "STAFF_LIMIT");
});
