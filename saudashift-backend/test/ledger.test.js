import test, { before, after } from "node:test";
import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { getPlatformProxy } from "wrangler";
import { app } from "../src/app.js";
import { createDb } from "../src/db/client.js";
import * as s from "../src/db/schema/index.js";
import { authRepository } from "../src/repositories/authRepository.js";
import { hmac, sha256 } from "../src/utils/crypto.js";

let proxy, env, db, A, B, branch, product, supplier, purchase;
const ORIGIN = "http://localhost:5173";

async function call(who, method, path, body, key = crypto.randomUUID()) {
  const headers = { Origin: ORIGIN, "Content-Type": "application/json", Cookie: who.cookie, "X-CSRF-Token": who.csrf, "Idempotency-Key": key };
  const res = await app.request(`/api/v1${path}`, { method, headers, body: body && JSON.stringify(body) }, env);
  return { status: res.status, ...(await res.json()) };
}
async function owner(tag) {
  const ids = await authRepository(db).createOwner({ name: tag, email: `${tag}@x.com`, phone: "9876543210", passwordHash: "", shopName: tag, status: "active" });
  const token = crypto.randomUUID();
  const csrf = await hmac(env.AUTH_PEPPER, `csrf:${token}`);
  await db.insert(s.sessions).values({ userId: ids.userId, tokenHash: await sha256(token), csrfHash: await sha256(csrf), expiresAt: Date.now() + 60_000 });
  return { ...ids, cookie: `__Host-sid=${token}`, csrf };
}
const stock = async () => (await call(A, "GET", `/products/${product}`)).data.quantity;
const buy = (extra, key) => call(A, "POST", "/purchases",
  { branchId: branch, supplierId: supplier, items: [{ productId: product, quantity: 5, costPaise: 2_000 }], ...extra }, key);

before(async () => {
  proxy = await getPlatformProxy({ persist: false, remoteBindings: false });
  for (const file of readdirSync("drizzle").filter((f) => f.endsWith(".sql")).sort()) {
    for (const sql of readFileSync(`drizzle/${file}`, "utf8").split("--> statement-breakpoint")) await proxy.env.DB.prepare(sql).run();
  }
  env = { DB: proxy.env.DB, APP_ENV: "production", FRONTEND_ORIGIN: ORIGIN, AUTH_PEPPER: "p".repeat(40) };
  db = createDb(env.DB);
  A = await owner("a");
  B = await owner("b");
  branch = (await call(A, "GET", "/branches")).data[0].id;
  product = (await call(A, "POST", "/products", { code: "B1", name: "Bulb", type: "sell", salePricePaise: 5_000 })).data.id;
  supplier = (await call(A, "POST", "/suppliers", { name: "Ravi Traders" })).data.id;
});
after(() => proxy.dispose());

test("a purchase adds stock once and records what is owed", async () => {
  const made = await buy({ taxPaise: 500, paidPaise: 4_000 }, "buy-key-1");
  assert.equal(made.status, 201);
  purchase = made.data.id;
  assert.equal(made.data.totalPaise, 10_500);
  assert.equal((await buy({}, "buy-key-1")).error.code, "ALREADY_DONE");
  assert.equal(await stock(), 5);
  assert.equal((await call(A, "GET", `/purchases/suppliers/${supplier}`)).data.duePaise, 6_500);
  const pay = (amountPaise) => call(A, "POST", `/purchases/${purchase}/payments`, { amountPaise, method: "bank" });
  assert.equal((await pay(6_501)).error.code, "OVERPAID");
  assert.equal((await pay(6_500)).data.paidPaise, 10_500);
});

test("a purchase cannot be cancelled after the stock is sold", async () => {
  const sold = await call(A, "POST", "/sales", { branchId: branch, items: [{ productId: product, quantity: 1 }], paidPaise: 5_000 });
  assert.equal(sold.status, 201);
  assert.equal((await call(A, "POST", `/purchases/${purchase}/cancel`, {})).error.code, "INSUFFICIENT_STOCK");
  await call(A, "POST", "/inventory/adjust", { branchId: branch, productId: product, change: 1, reason: "found" });
  const cancelled = (await call(A, "POST", `/purchases/${purchase}/cancel`, {})).data;
  assert.deepEqual([cancelled.status, cancelled.totalPaise, await stock()], ["cancelled", 0, 0]);
});

test("an expense and its payment stay together", async () => {
  const made = (await call(A, "POST", "/expenses", { branchId: branch, category: "Rent", amountPaise: 3_000, date: "2027-01-05" })).data;
  const paid = async () => (await call(A, "GET", "/payments?refType=expense")).data.items.map((p) => p.amountPaise);
  assert.deepEqual(await paid(), [3_000]);
  await call(A, "PATCH", `/expenses/${made.id}`, { amountPaise: 3_500 });
  assert.deepEqual(await paid(), [3_500]);
  await call(A, "DELETE", `/expenses/${made.id}`);
  assert.deepEqual(await paid(), []);
});

test("payments are listed with totals", async () => {
  await call(A, "POST", "/payments", { branchId: branch, direction: "in", amountPaise: 700, method: "upi", note: "Old balance" });
  const { totals } = (await call(A, "GET", "/payments")).data;
  const sum = (direction, method) => totals.find((t) => t.direction === direction && t.method === method)?.paise ?? 0;
  assert.equal(sum("in", "upi"), 700);
  assert.equal(sum("out", "bank"), 6_500);
});

test("another shop sees and changes nothing", async () => {
  assert.equal((await call(B, "GET", `/purchases/${purchase}`)).status, 404);
  assert.equal((await call(B, "GET", `/purchases/suppliers/${supplier}`)).status, 404);
  assert.equal((await call(B, "POST", "/expenses", { branchId: branch, category: "Xx", amountPaise: 1, date: "2027-01-01" })).status, 404);
  assert.deepEqual((await call(B, "GET", "/payments")).data.items, []);
});
