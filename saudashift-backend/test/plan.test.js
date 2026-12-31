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
import { requireFeature } from "../src/middleware/features.js";
import { authRepository } from "../src/repositories/authRepository.js";
import { hmac, sha256 } from "../src/utils/crypto.js";

let proxy, env, db, A, B, admin;
const ORIGIN = "http://localhost:5173";

async function signIn(userId) {
  const token = crypto.randomUUID();
  const csrf = await hmac(env.AUTH_PEPPER, `csrf:${token}`);
  await db.insert(s.sessions).values({ userId, tokenHash: await sha256(token), csrfHash: await sha256(csrf), expiresAt: Date.now() + 60_000 });
  return { cookie: `__Host-sid=${token}`, csrf };
}
async function call(who, method, path, body) {
  const headers = { Origin: ORIGIN, "Content-Type": "application/json", Cookie: who.cookie, "X-CSRF-Token": who.csrf };
  const res = await app.request(`/api/v1${path}`, { method, headers, body: body && JSON.stringify(body) }, env);
  return { status: res.status, ...(await res.json()) };
}
async function owner(tag) {
  const ids = await authRepository(db).createOwner({ name: tag, email: `${tag}@x.com`, phone: "9876543210", passwordHash: "", shopName: tag, status: "active" });
  return { ...ids, ...(await signIn(ids.userId)) };
}
async function featureStatus(shopId, feature) {
  const t = new Hono();
  t.onError(onError);
  t.use(async (c, next) => { c.set("tenant", { shopId }); await next(); });
  t.get("/", requireFeature(feature), (c) => c.text("ok"));
  return (await t.request("/", {}, env)).status;
}

before(async () => {
  proxy = await getPlatformProxy({ persist: false, remoteBindings: false });
  for (const file of readdirSync("drizzle").filter((f) => f.endsWith(".sql")).sort()) {
    for (const sql of readFileSync(`drizzle/${file}`, "utf8").split("--> statement-breakpoint")) await proxy.env.DB.prepare(sql).run();
  }
  env = { DB: proxy.env.DB, APP_ENV: "production", FRONTEND_ORIGIN: ORIGIN, AUTH_PEPPER: "p".repeat(40) };
  db = createDb(env.DB);
  A = await owner("a");
  B = await owner("b");
  const [root] = await db.insert(s.users).values({ email: "root@x.com", name: "Root", role: "super_admin" }).returning();
  admin = await signIn(root.id);
});
after(() => proxy.dispose());

test("a new shop is on Basic: one branch and no alerts", async () => {
  const mine = (await call(A, "GET", "/subscription")).data;
  assert.equal(mine.plan.name, "Basic");
  assert.equal((await call(A, "POST", "/branches", { name: "Two" })).error.code, "BRANCH_LIMIT");
  assert.equal(await featureStatus(A.shopId, "alerts"), 403);
});

test("a trial unlocks the plan once, and only for that shop", async () => {
  assert.equal((await call(A, "POST", "/subscription/trial", { planId: "plan_plus" })).status, 201);
  assert.equal((await call(A, "POST", "/branches", { name: "Two" })).status, 201);
  assert.equal(await featureStatus(A.shopId, "alerts"), 200);
  assert.equal((await call(B, "GET", "/subscription")).data.plan.name, "Basic");
  assert.equal((await call(A, "POST", "/subscription/trial", { planId: "plan_plus" })).error.code, "TRIAL_USED");
});

test("an expired subscription falls back to Basic", async () => {
  await db.update(s.subscriptions).set({ startsAt: 0, endsAt: 1 }).where(eq(s.subscriptions.shopId, A.shopId));
  assert.equal((await call(A, "GET", "/subscription")).data.plan.name, "Basic");
  assert.equal((await call(A, "POST", "/branches", { name: "Three" })).error.code, "BRANCH_LIMIT");
});

test("only the admin assigns plans and edits them", async () => {
  const body = { planId: "plan_plus", status: "active", days: 30 };
  assert.equal((await call(A, "POST", `/admin/shops/${A.shopId}/subscription`, body)).status, 403);
  assert.equal((await call(A, "PATCH", "/admin/plans/plan_basic", { branchLimit: 99 })).status, 403);
  assert.equal((await call(admin, "POST", `/admin/shops/${A.shopId}/subscription`, body)).data.staffLimit, 5);
  assert.equal((await call(admin, "PATCH", "/admin/plans/plan_basic", { name: "Free" })).error.code, "PROTECTED_PLAN");
  assert.equal((await call(admin, "DELETE", `/admin/shops/${A.shopId}/subscription`)).status, 200);
  assert.equal((await call(A, "GET", "/subscription")).data.subscription, null);
});

test("the admin sets the trial length", async () => {
  await call(admin, "PUT", "/admin/settings", { trialDays: 7 });
  const { data } = await call(B, "POST", "/subscription/trial", { planId: "plan_plus" });
  assert.equal(data.subscription.endsAt - data.subscription.startsAt, 7 * 86_400_000);
});

test("Pro and Business are no longer offered", async () => {
  const body = { planId: "plan_pro", status: "active", days: 30 };
  assert.equal((await call(admin, "POST", `/admin/shops/${A.shopId}/subscription`, body)).error.code, "PLAN_OFF");
  assert.deepEqual((await call(A, "GET", "/plans")).data.map((p) => p.name).sort(), ["Basic", "Plus"]);
});