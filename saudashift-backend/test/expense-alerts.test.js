import test, { before, after } from "node:test";
import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { getPlatformProxy } from "wrangler";
import { app } from "../src/app.js";
import { createDb } from "../src/db/client.js";
import * as s from "../src/db/schema/index.js";
import { authRepository } from "../src/repositories/authRepository.js";
import { hmac, sha256 } from "../src/utils/crypto.js";

let proxy, env, db, A, B, branch, product;
const ORIGIN = "http://localhost:5173";

async function run(file) {
  for (const sql of readFileSync(`drizzle/${file}`, "utf8").split("--> statement-breakpoint")) await proxy.env.DB.prepare(sql).run();
}
async function signIn(userId) {
  const token = crypto.randomUUID();
  const csrf = await hmac(env.AUTH_PEPPER, `csrf:${token}`);
  await db.insert(s.sessions).values({ userId, tokenHash: await sha256(token), csrfHash: await sha256(csrf), expiresAt: Date.now() + 60_000 });
  return { cookie: `__Host-sid=${token}`, csrf };
}
async function call(who, method, path, body) {
  const headers = { Origin: ORIGIN, "Content-Type": "application/json", Cookie: who.cookie, "X-CSRF-Token": who.csrf, "Idempotency-Key": crypto.randomUUID() };
  const res = await app.request(`/api/v1${path}`, { method, headers, body: body && JSON.stringify(body) }, env);
  return { status: res.status, ...(await res.json()) };
}
async function owner(tag) {
  const ids = await authRepository(db).createOwner({ name: tag, email: `${tag}@x.com`, phone: "9876543210", passwordHash: "", shopName: tag, status: "active" });
  return { ...ids, ...(await signIn(ids.userId)) };
}

before(async () => {
  proxy = await getPlatformProxy({ persist: false, remoteBindings: false });
  const files = readdirSync("drizzle").filter((f) => f.endsWith(".sql")).sort();
  for (const file of files.filter((f) => f < "0007")) await run(file);
  env = { DB: proxy.env.DB, APP_ENV: "production", FRONTEND_ORIGIN: ORIGIN, AUTH_PEPPER: "p".repeat(40) };
  db = createDb(env.DB);
  A = await owner("a");
  B = await owner("b");
  branch = (await call(A, "GET", "/branches")).data[0].id;
  // A row saved before the migration
  await env.DB.prepare("INSERT INTO expenses (id,shop_id,branch_id,category,amount_paise,date,note,created_at,updated_at) VALUES ('old',?,?,'Rent',100,'2026-12-01',?,0,0)")
    .bind(A.shopId, branch, "Shop rent\nTXN1\nLine one\nLine two").run();
  for (const file of files.filter((f) => f >= "0007")) await run(file);
  product = (await call(A, "POST", "/products", { code: "E1", name: "Drill", type: "both", salePricePaise: 100 })).data.id;
});
after(() => proxy.dispose());

const expense = (extra) => ({ branchId: branch, category: "Repair", amountPaise: 500, date: "2026-12-20", title: "Fix", ...extra });

test("the migration splits old notes", async () => {
  const [old] = (await call(A, "GET", "/expenses")).data;
  assert.deepEqual([old.title, old.reference, old.notes, old.productId], ["Shop rent", "TXN1", "Line one\nLine two", null]);
});

test("product, separate text fields and custom methods are saved", async () => {
  const made = (await call(A, "POST", "/expenses", expense({ productId: product, reference: "R9", notes: "n".repeat(1500), method: "Paytm Wallet" }))).data;
  assert.deepEqual([made.productId, made.reference, made.notes.length], [product, "R9", 1500]);
  const paid = (await call(A, "GET", "/payments?refType=expense")).data.items.find((p) => p.refId === made.id);
  assert.equal(paid.method, "Paytm Wallet");
  const changed = (await call(A, "PATCH", `/expenses/${made.id}`, { productId: null, method: "Bank Transfer" })).data;
  assert.deepEqual([changed.productId, changed.title], [null, "Fix"]);
  assert.equal((await call(A, "POST", "/expenses", expense({ method: "Deposit" }))).status, 400);
});

test("another shop's product cannot be linked", async () => {
  const other = (await call(B, "GET", "/branches")).data[0].id;
  assert.equal((await call(B, "POST", "/expenses", expense({ branchId: other, productId: product }))).status, 404);
});

test("staff get alerts, shop details and names within their access", async () => {
  await call(A, "POST", "/inventory/adjust", { branchId: branch, productId: product, change: 5, reason: "opening" });
  await call(A, "POST", "/sales", { branchId: branch, items: [{ productId: product, quantity: 1 }] });
  await call(A, "PATCH", "/shop", { gstin: "27ABCDE1234F1Z5", bill: { footer: "Come again" } });
  const second = (await call(A, "POST", "/branches", { name: "Second" }));
  const [user] = await db.insert(s.users).values({ email: "st@x.com", name: "St", role: "staff" }).returning();
  const [member] = await db.insert(s.staff).values({ shopId: A.shopId, userId: user.id, permissions: { sales: { view: true }, notifications: { view: true } } }).returning();
  await db.insert(s.staffBranches).values({ shopId: A.shopId, staffId: member.id, branchId: branch });
  const staff = await signIn(user.id);

  const shop = (await call(staff, "GET", "/shop")).data;
  assert.deepEqual([shop.gstin, shop.bill.footer, shop.status], ["27ABCDE1234F1Z5", "Come again", undefined]);
  assert.equal((await call(staff, "GET", "/branches")).data.length, 1, `second branch: ${second.status}`);
  assert.equal((await call(staff, "GET", "/products")).status, 403);
  assert.equal((await call(staff, "GET", "/sales?include=details")).data[0].items[0].productName, "Drill");
  assert.equal((await call(staff, "GET", "/alerts")).data.enabled, false); // Basic plan
  await db.update(s.subscriptions).set({ planId: "plan_plus" });
  await db.insert(s.subscriptions).values({ shopId: A.shopId, planId: "plan_plus", status: "active", startsAt: 0, endsAt: Date.now() + 100_000 });
  const alerts = (await call(staff, "GET", "/alerts")).data;
  assert.equal(alerts.enabled, true);
  assert.deepEqual(alerts.items.map((a) => a.title), ["Payment Pending"]); // no product or rental access
});