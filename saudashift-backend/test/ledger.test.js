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
  await call(A, "POST", "/payments", { branchId: branch, direction: "in", amountPaise: 700, method: "upi", notes: "Old balance" });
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

test("supplier balances, oldest-first payment and safe delete", async () => {
  const id = (await call(A, "POST", "/suppliers", { name: "Om Supplies", contactPerson: "Om" })).data.id;
  const order = () => call(A, "POST", "/purchases", { branchId: branch, supplierId: id, items: [{ productId: product, quantity: 1, costPaise: 1_000 }] });
  const first = (await order()).data.id;
  const second = (await order()).data.id;
  const row = async () => (await call(A, "GET", "/suppliers?search=Om")).data[0];
  assert.deepEqual([(await row()).contactPerson, (await row()).purchaseCount, (await row()).duePaise], ["Om", 2, 2_000]);
  const pay = (who, amountPaise) => call(who, "POST", `/purchases/suppliers/${id}/payments`, { amountPaise, method: "cash" });
  assert.equal((await pay(A, 2_001)).error.code, "OVERPAID");
  assert.equal((await pay(B, 100)).status, 404);
  assert.equal((await pay(A, 1_500)).data.duePaise, 500);
  const paid = async (p) => (await call(A, "GET", `/purchases/${p}`)).data.paidPaise;
  assert.deepEqual([await paid(first), await paid(second)], [1_000, 500]);
  assert.equal((await call(A, "DELETE", `/suppliers/${id}`)).error.code, "SUPPLIER_IN_USE");
  const unused = (await call(A, "POST", "/suppliers", { name: "Unused" })).data.id;
  assert.equal((await call(B, "DELETE", `/suppliers/${unused}`)).status, 404);
  assert.equal((await call(A, "DELETE", `/suppliers/${unused}`)).status, 200);
});

test("purchase date, cost price, details and custom methods", async () => {
  const item = (await call(A, "POST", "/products", { code: "PX", name: "Wire", type: "sell", extra: { brand: "Acme" } })).data.id;
  const sup = (await call(A, "POST", "/suppliers", { name: "Cost Co" })).data.id;
  const order = async (date, costPaise) => (await call(A, "POST", "/purchases",
    { branchId: branch, supplierId: sup, date, items: [{ productId: item, quantity: 2, costPaise }], paidPaise: 100, method: "Cheque" })).data;
  const cost = async () => (await call(A, "GET", `/products/${item}`)).data.extra;
  await order("2026-11-01", 700);
  const newer = await order("2026-12-01", 900);
  assert.equal(newer.date, "2026-12-01");
  assert.deepEqual(await cost(), { brand: "Acme", purchasePricePaise: 900 });
  const listed = (await call(A, "GET", "/purchases?include=details")).data.find((p) => p.id === newer.id);
  assert.deepEqual([listed.items[0].productName, listed.payments[0].method], ["Wire", "Cheque"]);
  assert.equal((await call(A, "POST", `/purchases/${newer.id}/cancel`, {})).status, 200);
  assert.equal((await cost()).purchasePricePaise, 700);
});

test("manual payments and bill payments are described and protected", async () => {
  const made = (await call(A, "POST", "/payments", { branchId: branch, direction: "in", amountPaise: 900, method: "Cheque", party: "Asha", date: "2026-11-05" })).data;
  const sold = (await call(A, "POST", "/products", { code: "PY", name: "Pipe", type: "sell", salePricePaise: 100 })).data.id;
  await call(A, "POST", "/inventory/adjust", { branchId: branch, productId: sold, change: 1, reason: "opening" });
  const buyer = (await call(A, "POST", "/customers", { name: "Kiran" })).data.id;
  const sale = (await call(A, "POST", "/sales", { branchId: branch, customerId: buyer, items: [{ productId: sold, quantity: 1 }], paidPaise: 100 })).data;
  const list = async () => (await call(A, "GET", "/payments?include=details&limit=50")).data.items;
  const billed = (await list()).find((p) => p.refId === sale.id);
  assert.deepEqual([billed.customerName, billed.billNumber], ["Kiran", sale.number]);
  assert.equal((await list()).find((p) => p.id === made.id).party, "Asha");
  assert.equal((await call(A, "PATCH", `/payments/${billed.id}`, { amountPaise: 1 })).status, 404);
  assert.equal((await call(A, "DELETE", `/payments/${billed.id}`)).status, 404);
  assert.equal((await call(B, "DELETE", `/payments/${made.id}`)).status, 404);
  assert.equal((await call(A, "PATCH", `/payments/${made.id}`, { amountPaise: 950 })).data.amountPaise, 950);
  assert.equal((await call(A, "DELETE", `/payments/${made.id}`)).status, 200);
});

test("customer totals and safe delete", async () => {
  const item = (await call(A, "POST", "/products", { code: "CU", name: "Tap", type: "sell", salePricePaise: 1_000 })).data.id;
  await call(A, "POST", "/inventory/adjust", { branchId: branch, productId: item, change: 5, reason: "opening" });
  const buyer = (await call(A, "POST", "/customers", { name: "Meera" })).data.id;
  await call(A, "POST", "/sales", { branchId: branch, customerId: buyer, items: [{ productId: item, quantity: 2 }], paidPaise: 500 });
  const row = (await call(A, "GET", "/customers?search=Meera")).data[0];
  assert.deepEqual([row.orderCount, row.spentPaise, row.duePaise], [1, 2_000, 1_500]);
  assert.equal((await call(A, "DELETE", `/customers/${buyer}`)).error.code, "CUSTOMER_IN_USE");
  const unused = (await call(A, "POST", "/customers", { name: "Nobody" })).data.id;
  assert.equal((await call(B, "DELETE", `/customers/${unused}`)).status, 404);
  assert.equal((await call(A, "DELETE", `/customers/${unused}`)).status, 200);
});

test("the admin shop list carries plan and staff count", async () => {
  const { shopRepository } = await import("../src/repositories/shopRepository.js");
  const list = () => shopRepository(db).list({ search: "", limit: 20, offset: 0 });
  const mine = async () => (await list()).find((r) => r.shop.id === A.shopId);
  assert.equal((await mine()).planName, null);
  await db.insert(s.subscriptions).values({ shopId: A.shopId, planId: "plan_plus", status: "active", startsAt: 0, endsAt: Date.now() + 100_000 });
  assert.equal((await mine()).planName, "Plus");
  assert.equal(typeof (await mine()).staffCount, "number");
});

test("a bill's tax does not change the shop setting", async () => {
  const item = (await call(A, "POST", "/products", { code: "TX", name: "Nail", type: "sell", salePricePaise: 1_000 })).data.id;
  await call(A, "POST", "/inventory/adjust", { branchId: branch, productId: item, change: 1, reason: "opening" });
  const before = (await call(A, "GET", "/sales/tax-settings")).data;
  const sale = (await call(A, "POST", "/sales", { branchId: branch, items: [{ productId: item, quantity: 1 }], tax: { enabled: true, rateBp: 500, included: false } })).data;
  assert.equal(sale.totalPaise, 1_050);
  assert.deepEqual((await call(A, "GET", "/sales/tax-settings")).data, before);
});
test("the purchases page gets filtered pages and totals, one shop at a time", async () => {
  const all = (await call(A, "GET", "/purchases?limit=50")).data;
  const { data } = await call(A, "GET", "/purchases/summary");
  assert.equal(data.all, all.length);
  assert.equal(data.totalPaise, all.reduce((total, p) => total + p.totalPaise, 0));
  assert.equal((await call(A, "GET", "/purchases?search=Ravi&limit=50")).data.length, all.filter((p) => p.supplierId === supplier).length);
  assert.equal((await call(A, "GET", "/purchases/summary?from=2000-01-01&to=2000-01-02")).data.bills, 0);
  assert.equal((await call(B, "GET", "/purchases/summary?search=Ravi")).data.matched, 0);
});

test("the expenses page gets filtered pages and totals, one shop at a time", async () => {
  const made = await call(A, "POST", "/expenses", { branchId: branch, category: "Rent", amountPaise: 4_000, date: "2026-01-05", title: "Shop rent", method: "upi" });
  assert.equal(made.status, 201);
  const { data } = await call(A, "GET", "/expenses?search=shop&category=Rent&method=upi");
  assert.deepEqual(data.map((e) => [e.title, e.method]), [["Shop rent", "upi"]]);
  const totals = (await call(A, "GET", "/expenses/summary?from=2026-01-05&to=2026-01-05&method=upi")).data;
  assert.deepEqual([totals.bills, totals.totalPaise, totals.highestPaise], [1, 4_000, 4_000]);
  assert.equal((await call(B, "GET", "/expenses/summary")).data.all, 0);
});