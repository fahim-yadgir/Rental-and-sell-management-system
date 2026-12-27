import test, { before, after } from "node:test";
import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { eq } from "drizzle-orm";
import { getPlatformProxy } from "wrangler";
import { app } from "../src/app.js";
import { createDb } from "../src/db/client.js";
import * as s from "../src/db/schema/index.js";
import { authRepository } from "../src/repositories/authRepository.js";
import { hmac, sha256 } from "../src/utils/crypto.js";

let proxy, env, db, A, B, admin, staff;
const ORIGIN = "http://localhost:5173";

async function signIn(userId) {
  const token = crypto.randomUUID();
  const csrf = await hmac(env.AUTH_PEPPER, `csrf:${token}`);
  await db.insert(s.sessions).values({ userId, tokenHash: await sha256(token), csrfHash: await sha256(csrf), expiresAt: Date.now() + 60_000 });
  return { cookie: `__Host-sid=${token}`, csrf };
}

async function call(who, method, path, body) {
  const headers = { Origin: ORIGIN, "Content-Type": "application/json" };
  if (who) Object.assign(headers, { Cookie: who.cookie, "X-CSRF-Token": who.csrf });
  const res = await app.request(`/api/v1${path}`, { method, headers, body: body && JSON.stringify(body) }, env);
  return { status: res.status, ...(await res.json()) };
}

async function owner(tag) {
  const ids = await authRepository(db).createOwner({ name: tag, email: `${tag}@x.com`, phone: "9876543210", passwordHash: "", shopName: `Shop ${tag}`, status: "active" });
  return { ...ids, ...(await signIn(ids.userId)) };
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
  await db.insert(s.subscriptions).values({ shopId: A.shopId, planId: "plan_plus", status: "active", startsAt: 0, endsAt: Date.now() + 60_000 });
  const [adminUser] = await db.insert(s.users).values({ email: "root@x.com", name: "Root", role: "super_admin" }).returning();
  admin = await signIn(adminUser.id);
});
after(() => proxy.dispose());

const branchesOf = async (who) => (await call(who, "GET", "/branches")).data;

test("a new shop has one main branch and sees only its own", async () => {
  assert.deepEqual((await branchesOf(A)).map((b) => b.shopId), [A.shopId]);
  assert.equal((await call(A, "GET", "/shop")).data.id, A.shopId);
});

test("shop A cannot change or delete shop B's branch", async () => {
  const [target] = await branchesOf(B);
  assert.equal((await call(A, "PATCH", `/branches/${target.id}`, { name: "Hacked" })).status, 404);
  assert.equal((await call(A, "DELETE", `/branches/${target.id}`)).status, 404);
  assert.equal((await branchesOf(B))[0].name, "Main branch");
});

test("shop ids from the browser are refused", async () => {
  assert.equal((await call(A, "POST", "/branches", { name: "Sneaky", shopId: B.shopId })).status, 400);
  assert.equal((await call(A, "PATCH", "/shop", { id: B.shopId, name: "Mine" })).status, 400);
});

test("owner manages branches; used and last branches stay", async () => {
  assert.equal((await call(A, "DELETE", `/branches/${(await branchesOf(A))[0].id}`)).error.code, "LAST_BRANCH");
  const made = await call(A, "POST", "/branches", { name: "Kothrud" });
  assert.equal(made.status, 201);
  assert.equal((await call(A, "POST", "/branches", { name: "Kothrud" })).status, 409);
  await db.insert(s.expenses).values({ shopId: A.shopId, branchId: made.data.id, category: "rent", amountPaise: 1, date: "2027-01-01" });
  assert.equal((await call(A, "DELETE", `/branches/${made.data.id}`)).error.code, "IN_USE");
});

test("staff see only assigned branches and cannot edit", async () => {
  const [user] = await db.insert(s.users).values({ email: "st@x.com", name: "St", role: "staff" }).returning();
  const [member] = await db.insert(s.staff).values({ shopId: A.shopId, userId: user.id }).returning();
  const assigned = (await branchesOf(A)).find((b) => b.name === "Kothrud");
  await db.insert(s.staffBranches).values({ shopId: A.shopId, staffId: member.id, branchId: assigned.id });
  staff = await signIn(user.id);
  assert.deepEqual((await branchesOf(staff)).map((b) => b.id), [assigned.id]);
  assert.equal((await call(staff, "PATCH", `/branches/${assigned.id}`, { name: "No" })).status, 403);
  // GSTIN is printed on staff bills; account status stays owner-only
  assert.equal((await call(staff, "GET", "/shop")).data.status, undefined);
});

test("only the super admin reaches admin routes", async () => {
  for (const who of [A, staff]) assert.equal((await call(who, "GET", "/admin/shops")).status, 403);
  assert.equal((await call(null, "GET", "/admin/shops")).status, 401);
  assert.equal((await call(admin, "GET", "/shop")).status, 403);
  const found = await call(admin, "GET", "/admin/shops?search=b@x.com");
  assert.deepEqual(found.data.map((row) => row.shop.id), [B.shopId]);
  assert.equal(found.data[0].owner.passwordHash, undefined);
});

test("admin creates a shop and suspending blocks its users", async () => {
  const body = { shopName: "New", ownerName: "Nina", email: "n@x.com", phone: "9876543211" };
  const made = await call(admin, "POST", "/admin/shops", body);
  assert.equal(made.status, 201);
  assert.equal(made.data.branchCount, 1);
  assert.equal((await call(admin, "POST", "/admin/shops", body)).status, 409);
  await call(admin, "PATCH", `/admin/shops/${A.shopId}`, { status: "suspended" });
  assert.equal((await call(A, "GET", "/shop")).status, 403);
  assert.equal((await call(staff, "GET", "/branches")).status, 403);
  assert.equal((await call(B, "GET", "/shop")).status, 200);
  assert.ok((await db.select().from(s.activityLogs).where(eq(s.activityLogs.shopId, A.shopId))).length > 0);
});