import test, { before, after } from "node:test";
import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { getPlatformProxy } from "wrangler";
import { app } from "../src/app.js";
import { createDb } from "../src/db/client.js";
import * as s from "../src/db/schema/index.js";
import { authRepository } from "../src/repositories/authRepository.js";
import { hmac, sha256 } from "../src/utils/crypto.js";

let proxy, env, db, A, B, branch, product, customer, sale;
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
const stock = async () => (await call(A, "GET", `/products/${product}`)).data.quantity;
const order = (quantity, extra) => ({ branchId: branch, items: [{ productId: product, quantity }], ...extra });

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
  product = (await call(A, "POST", "/products", { code: "C1", name: "Chair", type: "sell", salePricePaise: 10_000 })).data.id;
  await call(A, "POST", "/inventory/adjust", { branchId: branch, productId: product, change: 10, reason: "opening" });
  customer = (await call(A, "POST", "/customers", { name: "Meena", phone: "9876500000" })).data.id;
  await call(A, "PUT", "/sales/tax-settings", { enabled: true, rateBp: 1800, included: false });
});
after(() => proxy.dispose());

test("the server calculates the bill and reduces stock", async () => {
  const res = await call(A, "POST", "/sales", order(3, { customerId: customer, discountPaise: 5_000, paidPaise: 10_000 }), "sale-key-1");
  assert.equal(res.status, 201);
  sale = res.data.id;
  assert.deepEqual([res.data.subtotalPaise, res.data.taxPaise, res.data.totalPaise, res.data.number], [30_000, 4_500, 29_500, "S-000001"]);
  assert.equal(await stock(), 7);
  assert.equal((await call(A, "GET", `/customers/${customer}`)).data.outstandingPaise, 19_500);
  assert.equal((await call(A, "POST", "/sales", order(3), "sale-key-1")).error.code, "ALREADY_DONE");
  assert.equal(await stock(), 7);
});

test("prices from the browser are refused; overselling saves nothing", async () => {
  const cheat = { branchId: branch, items: [{ productId: product, quantity: 1, pricePaise: 1 }] };
  assert.equal((await call(A, "POST", "/sales", cheat)).status, 400);
  assert.equal((await call(A, "POST", "/sales", order(8))).error.code, "INSUFFICIENT_STOCK");
  assert.equal((await call(A, "GET", "/sales")).data.length, 1);
  assert.equal(await stock(), 7);
});

test("another shop cannot see or touch the sale or customer", async () => {
  assert.equal((await call(B, "GET", `/sales/${sale}`)).status, 404);
  assert.equal((await call(B, "GET", `/customers/${customer}`)).status, 404);
  assert.equal((await call(B, "POST", `/sales/${sale}/payments`, { amountPaise: 1, method: "cash" })).status, 404);
  assert.equal((await call(B, "POST", "/sales", order(1))).status, 404);
  assert.deepEqual((await call(B, "GET", "/customers")).data, []);
});

test("payments cannot exceed the amount due, even together", async () => {
  const pay = () => call(A, "POST", `/sales/${sale}/payments`, { amountPaise: 15_000, method: "upi" });
  const results = await Promise.all([pay(), pay()]);
  assert.deepEqual(results.map((r) => r.status).sort(), [200, 409]);
  assert.equal((await call(A, "GET", `/sales/${sale}`)).data.paidPaise, 25_000);
});

test("returns restock, reduce the bill and refund the excess", async () => {
  const give = (quantity) => call(A, "POST", `/sales/${sale}/returns`, { items: [{ productId: product, quantity }], reason: "damaged" });
  const first = (await give(1)).data;
  assert.equal(await stock(), 8);
  assert.equal(first.totalPaise, 29_500 - 9_833);
  assert.equal(first.paidPaise, first.totalPaise);
  assert.equal(first.payments.find((p) => p.kind === "refund").amountPaise, 25_000 - first.totalPaise);
  assert.equal((await give(3)).error.code, "OVER_RETURN");
  const last = (await give(2)).data;
  assert.deepEqual([last.totalPaise, last.paidPaise, last.status], [0, 0, "returned"]);
  assert.equal(await stock(), 10);
});

test("staff: permissions apply and their cash waits for the owner", async () => {
  const [user] = await db.insert(s.users).values({ email: "st@x.com", name: "St", role: "staff" }).returning();
  const [member] = await db.insert(s.staff).values({ shopId: A.shopId, userId: user.id, permissions: { sales: { create: true, view: true } } }).returning();
  await db.insert(s.staffBranches).values({ shopId: A.shopId, staffId: member.id, branchId: branch });
  const staff = await signIn(user.id);
  assert.equal((await call(staff, "POST", "/sales", order(1, { paidPaise: 100 }))).status, 403);
  await db.update(s.staff).set({ permissions: { sales: { create: true, collectPayment: true } } });
  const made = (await call(staff, "POST", "/sales", order(1, { paidPaise: 100 }))).data;
  const [cash] = made.payments;
  assert.equal(cash.verifiedAt, null);
  assert.equal((await call(staff, "POST", `/payments/${cash.id}/verify`)).status, 403);
  assert.ok((await call(A, "POST", `/payments/${cash.id}/verify`)).data.verifiedAt);
  assert.equal((await call(staff, "POST", `/sales/${made.id}/returns`, { items: [{ productId: product, quantity: 1 }], reason: "no" })).status, 403);
});

test("the sales page gets filtered pages and totals from the server", async () => {
  const { data } = await call(A, "GET", "/sales/summary");
  const bills = (await call(A, "GET", "/sales?limit=50")).data;
  const live = bills.filter((bill) => bill.status !== "returned");
  assert.equal(data.all, bills.length);
  assert.equal(data.billedPaise, live.reduce((total, bill) => total + bill.totalPaise, 0));
  assert.equal((await call(A, "GET", "/sales?search=Meena")).data.length, bills.filter((bill) => bill.customerId === customer).length);
  assert.equal((await call(A, "GET", "/sales/summary?from=1&to=2")).data.bills, 0);
  assert.equal((await call(B, "GET", "/sales/summary?search=Meena")).data.matched, 0);
});

test("the dashboard is added up on the server, one shop at a time", async () => {
  const today = new Date().toISOString().slice(0, 10);
  const { data, status } = await call(A, "GET", `/dashboard?today=${today}`);
  assert.equal(status, 200);
  const bills = (await call(A, "GET", "/sales?limit=50")).data.filter((bill) => bill.status !== "returned");
  assert.equal(data.period.sales, bills.reduce((total, bill) => total + bill.totalPaise, 0));
  assert.equal(data.customers, 1);
  assert.equal((await call(B, "GET", `/dashboard?today=${today}`)).data.period.revenue, 0);
});

test("the customers page gets filtered pages and totals, one shop at a time", async () => {
  const all = (await call(A, "GET", "/customers?limit=50")).data;
  const { data } = await call(A, "GET", "/customers/summary");
  assert.equal(data.all, all.length);
  assert.equal(data.duePaise, all.reduce((total, c) => total + c.duePaise, 0));
  assert.equal((await call(A, "GET", "/customers?balance=outstanding&limit=50")).data.length, all.filter((c) => c.duePaise > 0).length);
  assert.equal((await call(A, "GET", "/customers/summary?balance=clear")).data.matched, all.filter((c) => c.duePaise === 0).length);
  assert.equal((await call(B, "GET", "/customers/summary?search=Meena")).data.matched, 0);
});

test("the shop logo is kept in R2, one per shop", async () => {
  env.FILES = proxy.env.FILES;
  const logo = "data:image/png;base64,iVBORw0KGgo=";
  assert.equal((await call(A, "PUT", "/shop/logo", { logo })).status, 200);
  assert.equal((await call(A, "GET", "/shop/logo")).data.logo, logo);
  assert.equal((await call(B, "GET", "/shop/logo")).data.logo, "");
  assert.equal((await call(A, "PUT", "/shop/logo", { logo: "data:text/html;base64,PGI+" })).status, 400);
});

test("WhatsApp test mode charges the wallet once per bill, only with consent", async () => {
  const { whatsappRepository } = await import("../src/repositories/whatsappRepository.js");
  const { createDb } = await import("../src/db/client.js");
  const s = await import("../src/db/schema/index.js");
  const repo = whatsappRepository(createDb(env.DB));
  const db = createDb(env.DB);
  const [shop] = await db.select().from(s.shops).limit(1);
  const [bill] = (await db.select().from(s.sales)).filter((row) => row.shopId === shop.id && row.customerId);
  await db.insert(s.subscriptions).values({ shopId: shop.id, planId: "plan_plus", status: "active", startsAt: 0, endsAt: Date.now() + 86_400_000 })
    .onConflictDoNothing();
  await repo.saveAutomation(shop.id, { master: true, on: { receipt: true } });
  await repo.addMoney(shop.id, 1000, "reference-1");
  const balance = async () => (await repo.wallet(shop.id)).balancePaise;

  await repo.notify(shop.id, "receipt", bill.id); // no consent yet
  assert.equal(await balance(), 1000);
  await db.update(s.customers).set({ whatsappConsent: 1 });
  await repo.notify(shop.id, "receipt", bill.id);
  await repo.notify(shop.id, "receipt", bill.id);
  assert.equal(await balance(), 967);
  assert.equal((await call(B, "GET", "/whatsapp")).data.balancePaise, 0);
  assert.equal((await call(A, "GET", "/whatsapp-admin")).status, 403);
});

test("a signed Razorpay webhook adds wallet money once", async () => {
  const { sign } = await import("../src/integrations/razorpay.js");
  const { whatsappRepository } = await import("../src/repositories/whatsappRepository.js");
  const { createDb } = await import("../src/db/client.js");
  const s = await import("../src/db/schema/index.js");
  const repo = whatsappRepository(createDb(env.DB));
  const [shop] = await createDb(env.DB).select().from(s.shops).limit(1);
  const before = (await repo.wallet(shop.id))?.balancePaise ?? 0;
  await repo.startRecharge(shop.id, 50_000, "order_test_1");
  const body = JSON.stringify({ event: "payment.captured", payload: { payment: { entity: { id: "pay_1", order_id: "order_test_1" } } } });
  const post = (signature) => app.request("/api/v1/webhooks/razorpay", { method: "POST", body, headers: { "X-Razorpay-Signature": signature } },
    { ...env, RAZORPAY_WEBHOOK_SECRET: "secret" });
  assert.equal((await post("wrong")).status, 401);
  for (let i = 0; i < 2; i++) assert.equal((await post(await sign(body, "secret"))).status, 200);
  assert.equal((await repo.wallet(shop.id)).balancePaise, before + 50_000);
});

test("a failed delivery report from Meta refunds the message once", async () => {
  const { sign } = await import("../src/integrations/razorpay.js");
  const { whatsappRepository } = await import("../src/repositories/whatsappRepository.js");
  const { createDb } = await import("../src/db/client.js");
  const s = await import("../src/db/schema/index.js");
  const db = createDb(env.DB);
  const repo = whatsappRepository(db);
  const [shop] = await db.select().from(s.shops).limit(1);
  const [branch] = await db.select().from(s.branches).limit(1);
  const before = (await repo.wallet(shop.id)).balancePaise;
  await db.insert(s.whatsappMessages).values({ shopId: shop.id, branchId: branch.id, event: "receipt", toPhone: "9000000000",
    dedupeKey: "report-test", status: "sent", costPaise: 33, metaMessageId: "wamid.1" });
  const body = JSON.stringify({ entry: [{ changes: [{ value: { statuses: [{ id: "wamid.1", status: "failed" }] } }] }] });
  const signature = `sha256=${await sign(body, "app-secret")}`;
  for (let i = 0; i < 2; i++) {
    const res = await app.request("/api/v1/webhooks/whatsapp", { method: "POST", body, headers: { "X-Hub-Signature-256": signature } },
      { ...env, META_APP_SECRET: "app-secret" });
    assert.equal(res.status, 200);
  }
  assert.equal((await repo.wallet(shop.id)).balancePaise, before + 33);
});