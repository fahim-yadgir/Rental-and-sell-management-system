import test, { before, after } from "node:test";
import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { getPlatformProxy } from "wrangler";
import { app } from "../src/app.js";
import { createDb } from "../src/db/client.js";
import * as s from "../src/db/schema/index.js";
import { authRepository } from "../src/repositories/authRepository.js";
import { hmac, sha256 } from "../src/utils/crypto.js";

let proxy, env, db, A, B, staff, product, main, second;
const ORIGIN = "http://localhost:5173";

async function signIn(userId) {
  const token = crypto.randomUUID();
  const csrf = await hmac(env.AUTH_PEPPER, `csrf:${token}`);
  await db.insert(s.sessions).values({ userId, tokenHash: await sha256(token), csrfHash: await sha256(csrf), expiresAt: Date.now() + 60_000 });
  return { cookie: `__Host-sid=${token}`, csrf };
}
async function call(who, method, path, body, key = crypto.randomUUID()) {
  const headers = { Origin: ORIGIN, "Content-Type": "application/json", Cookie: who.cookie, "X-CSRF-Token": who.csrf, "Idempotency-Key": key };
  const res = await app.request(`/api/v1${path}`, { method, headers, body: body && JSON.stringify(body) }, env);
  return { status: res.status, ...(await res.json()) };
}
async function owner(tag) {
  const ids = await authRepository(db).createOwner({ name: tag, email: `${tag}@x.com`, phone: "9876543210", passwordHash: "", shopName: tag, status: "active" });
  return { ...ids, ...(await signIn(ids.userId)) };
}
const quantityAt = async (branchId) => (await call(A, "GET", `/products/${product}`)).data.stock.find((r) => r.branchId === branchId)?.onHand ?? 0;
const camera = { code: "CAM1", name: "Camera", type: "both", salePricePaise: 5_000_000 };

before(async () => {
  proxy = await getPlatformProxy({ persist: false, remoteBindings: false });
  for (const file of readdirSync("drizzle").filter((f) => f.endsWith(".sql")).sort()) {
    for (const sql of readFileSync(`drizzle/${file}`, "utf8").split("--> statement-breakpoint")) await proxy.env.DB.prepare(sql).run();
  }
  env = { DB: proxy.env.DB, APP_ENV: "production", FRONTEND_ORIGIN: ORIGIN, AUTH_PEPPER: "p".repeat(40) };
  db = createDb(env.DB);
  A = await owner("a");
  B = await owner("b");
  main = (await call(A, "GET", "/branches")).data[0].id;
  [{ id: second }] = await db.insert(s.branches).values({ shopId: A.shopId, name: "Second" }).returning();
});
after(() => proxy.dispose());

test("create a product; codes are unique per shop", async () => {
  const made = await call(A, "POST", "/products", camera);
  assert.equal(made.status, 201);
  product = made.data.id;
  assert.equal((await call(A, "POST", "/products", camera)).status, 409);
  assert.equal((await call(B, "POST", "/products", camera)).status, 201);
  assert.equal((await call(A, "POST", "/products", { ...camera, code: "X", salePricePaise: 10.5 })).status, 400);
});

test("another shop cannot read, edit or move it", async () => {
  assert.equal((await call(B, "GET", `/products/${product}`)).status, 404);
  assert.equal((await call(B, "PATCH", `/products/${product}`, { name: "Hacked" })).status, 404);
  assert.equal((await call(B, "POST", "/inventory/adjust", { branchId: main, productId: product, change: 5, reason: "steal" })).status, 404);
  assert.equal((await call(B, "GET", "/products")).data.some((p) => p.id === product), false);
});

test("stock never goes negative and a repeat is ignored", async () => {
  const add = { branchId: main, productId: product, change: 10, reason: "opening stock" };
  assert.equal((await call(A, "POST", "/inventory/adjust", add, "same-key-1")).data.quantity, 10);
  assert.equal((await call(A, "POST", "/inventory/adjust", add, "same-key-1")).error.code, "ALREADY_DONE");
  assert.equal((await call(A, "POST", "/inventory/adjust", { ...add, change: -11 })).error.code, "INSUFFICIENT_STOCK");
  assert.equal(await quantityAt(main), 10);
  assert.equal((await call(A, "GET", `/products/${product}/movements`)).data.length, 1);
});

test("a transfer moves both sides or neither", async () => {
  const move = { fromBranchId: main, toBranchId: second, productId: product, quantity: 4 };
  assert.equal((await call(A, "POST", "/inventory/transfer", move)).data.quantity, 10);
  assert.equal(await quantityAt(main), 6);
  assert.equal(await quantityAt(second), 4);
  assert.equal((await call(A, "POST", "/inventory/transfer", { ...move, quantity: 7 })).error.code, "INSUFFICIENT_STOCK");
  assert.equal(await quantityAt(main), 6);
  assert.equal(await quantityAt(second), 4);
});

test("low stock is reported per branch", async () => {
  await call(A, "PUT", "/inventory/min-stock", { branchId: second, productId: product, minStock: 4 });
  assert.deepEqual((await call(A, "GET", "/inventory/low-stock")).data.map((r) => r.branchId), [second]);
});

test("staff need permission and see only their branch", async () => {
  const [user] = await db.insert(s.users).values({ email: "st@x.com", name: "St", role: "staff" }).returning();
  const [member] = await db.insert(s.staff).values({ shopId: A.shopId, userId: user.id, permissions: { products: { view: true } } }).returning();
  await db.insert(s.staffBranches).values({ shopId: A.shopId, staffId: member.id, branchId: second });
  staff = await signIn(user.id);
  assert.equal((await call(staff, "GET", `/products/${product}`)).data.quantity, 4);
  assert.equal((await call(staff, "POST", "/products", { ...camera, code: "S1" })).status, 403);
  assert.equal((await call(staff, "POST", "/inventory/adjust", { branchId: second, productId: product, change: 1, reason: "no" })).status, 403);
});

test("removing a product only hides it", async () => {
  await call(A, "PATCH", `/products/${product}`, { status: "inactive" });
  assert.equal((await call(A, "GET", "/products")).data.length, 0);
  assert.equal((await call(A, "GET", "/products?status=inactive")).data.length, 1);
});

test("a full page of products still shows correct stock", async () => {
  const shop = await owner("big");
  const branch = (await call(shop, "GET", "/branches")).data[0].id;
  for (let i = 0; i < 50; i++) {
    const [p] = await db.insert(s.products).values({ shopId: shop.shopId, code: `P${i}`, name: `Item ${i}`, type: "sell" }).returning();
    await db.insert(s.inventory).values({ shopId: shop.shopId, branchId: branch, productId: p.id, onHand: 2 });
  }
  const page = await call(shop, "GET", "/products?limit=50");
  assert.equal(page.status, 200);
  assert.deepEqual([page.data.length, page.data.every((p) => p.quantity === 2)], [50, true]);
});

test("website-only fields are saved and limited", async () => {
  const extra = { brand: "Sony", purchasePricePaise: 100, customFields: [{ key: "Colour", value: "Black" }] };
  const made = await call(A, "POST", "/products", { ...camera, code: "EX1", extra });
  assert.deepEqual(made.data.extra, extra);
  assert.equal((await call(A, "PATCH", `/products/${made.data.id}`, { extra: { admin: true } })).status, 400);
});
