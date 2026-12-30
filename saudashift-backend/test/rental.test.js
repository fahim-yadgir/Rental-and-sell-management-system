import test, { before, after } from "node:test";
import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { eq } from "drizzle-orm";
import { getPlatformProxy } from "wrangler";
import { app } from "../src/app.js";
import { createDb } from "../src/db/client.js";
import * as s from "../src/db/schema/index.js";
import { authRepository } from "../src/repositories/authRepository.js";
import { today } from "../src/services/rentalService.js";
import { hmac, sha256 } from "../src/utils/crypto.js";

let proxy, env, db, A, B, branch, product, customer;
const ORIGIN = "http://localhost:5173";
const day = (n) => new Date(Date.parse(today()) + n * 86_400_000).toISOString().slice(0, 10);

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
const book = (quantity, from, to, extra) => call(A, "POST", "/rentals",
  { branchId: branch, customerId: customer, startDate: day(from), dueDate: day(to), items: [{ productId: product, quantity }], ...extra });
const give = (id, quantity, extra) => call(A, "POST", `/rentals/${id}/returns`, { items: [{ productId: product, quantity }], ...extra });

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
  product = (await call(A, "POST", "/products", { code: "T1", name: "Tent", type: "both", salePricePaise: 90_000, rentPricePaise: 1_000, depositPaise: 5_000 })).data.id;
  await call(A, "POST", "/inventory/adjust", { branchId: branch, productId: product, change: 3, reason: "opening" });
  customer = (await call(A, "POST", "/customers", { name: "Meena" })).data.id;
  await call(A, "PUT", "/rentals/settings", { lateFeePaisePerDay: 500, graceDays: 1 });
});
after(() => proxy.dispose());

test("bookings cannot overlap beyond stock, even at the same moment", async () => {
  const first = await book(2, 10, 12);
  assert.equal(first.status, 201);
  assert.deepEqual([first.data.totalPaise, first.data.depositPaise], [4_000, 10_000]);
  assert.equal((await book(2, 11, 13)).error.code, "NOT_AVAILABLE");
  assert.equal((await book(3, 13, 14)).status, 201); // different dates
  const both = await Promise.all([book(2, 20, 22), book(2, 21, 23)]);
  assert.deepEqual(both.map((r) => r.status).sort(), [201, 409]);
});

test("booked stock cannot be sold or removed, and extensions are checked", async () => {
  const sale = { branchId: branch, items: [{ productId: product, quantity: 1 }] };
  assert.equal((await call(A, "POST", "/sales", sale)).error.code, "RESERVED");
  assert.equal((await call(A, "POST", "/inventory/adjust", { productId: product, branchId: branch, change: -1, reason: "broken" })).error.code, "RESERVED");
  const list = (await call(A, "GET", "/rentals")).data;
  const first = list.find((r) => r.number === "R-000001");
  assert.equal((await call(A, "POST", `/rentals/${first.id}/extend`, { dueDate: day(13) })).error.code, "NOT_AVAILABLE");
  for (const r of list) assert.equal((await call(A, "POST", `/rentals/${r.id}/cancel`, {})).status, 200);
});

test("partial return, late fee, and deposit settlement", async () => {
  const made = (await book(2, 0, 2, { paidPaise: 1_000, depositPaidPaise: 10_000 })).data;
  assert.equal(made.depositHeldPaise, 10_000);
  assert.equal((await give(made.id, 1)).data.status, "active");
  assert.equal((await call(A, "GET", "/rentals/" + made.id)).data.items[0].returnedQty, 1);
  await db.update(s.rentals).set({ startDate: day(-5), dueDate: day(-3) }).where(eq(s.rentals.id, made.id));
  const done = (await give(made.id, 1, { damagePaise: 700 })).data;
  assert.equal(done.lateFeePaise, 1_000); // 3 days late, 1 day of grace
  assert.equal(done.totalPaise, 4_000 + 1_000 + 700);
  assert.deepEqual([done.paidPaise, done.depositHeldPaise, done.status], [done.totalPaise, 0, "returned"]);
  assert.equal(done.payments.find((p) => p.kind === "deposit_refund").amountPaise, 10_000 - (done.totalPaise - 1_000));
  assert.equal((await give(made.id, 1)).status, 409);
});

test("an extension adds rent; deposit and payments are limited", async () => {
  const made = (await book(1, 30, 31)).data;
  const extended = (await call(A, "POST", `/rentals/${made.id}/extend`, { dueDate: day(34) })).data;
  assert.equal(extended.totalPaise, 4_000);
  const pay = (body) => call(A, "POST", `/rentals/${made.id}/payments`, { method: "upi", ...body });
  assert.equal((await pay({ amountPaise: 5_001 })).error.code, "OVERPAID");
  assert.equal((await pay({ amountPaise: 5_001, kind: "deposit" })).error.code, "DEPOSIT_TOO_HIGH");
  assert.equal((await pay({ amountPaise: 5_000, kind: "deposit" })).status, 200);
});

test("another shop cannot reach a rental", async () => {
  const [rental] = (await call(A, "GET", "/rentals")).data;
  assert.equal((await call(B, "GET", `/rentals/${rental.id}`)).status, 404);
  assert.equal((await call(B, "POST", `/rentals/${rental.id}/cancel`, {})).status, 404);
  assert.deepEqual((await call(B, "GET", "/rentals")).data, []);
});

test("the bill can set its own deposit, and the owner the late fee", async () => {
  const made = (await book(1, 0, 1, { depositPaise: 800, depositPaidPaise: 800 })).data;
  assert.equal(made.depositPaise, 800);
  assert.equal((await give(made.id, 1, { lateFeePaise: 300 })).data.lateFeePaise, 300);
});

test("owner edits price and lines, with availability checked and excess refunded", async () => {
  const made = (await book(1, 40, 41, { items: [{ productId: product, quantity: 1, pricePaise: 2_000 }], paidPaise: 2_000, depositPaise: 500, depositPaidPaise: 500 })).data;
  assert.equal(made.totalPaise, 2_000);
  const edit = (quantity, pricePaise) => call(A, "PUT", `/rentals/${made.id}`, { customerId: customer, startDate: day(40), dueDate: day(41), items: [{ productId: product, quantity, pricePaise }], depositPaise: 200 });
  assert.equal((await edit(4, 100)).error.code, "NOT_AVAILABLE");
  const changed = (await edit(2, 700)).data;
  assert.deepEqual([changed.totalPaise, changed.paidPaise, changed.depositHeldPaise, changed.items[0].quantity], [1_400, 1_400, 200, 2]);
});

test("the owner keeps part of a deposit", async () => {
  const made = (await book(1, 0, 1, { paidPaise: 1_000, depositPaise: 800, depositPaidPaise: 800 })).data;
  assert.equal((await give(made.id, 1, { keepDepositPaise: 801 })).error.code, "KEEP_TOO_HIGH");
  const done = (await give(made.id, 1, { keepDepositPaise: 300 })).data;
  assert.deepEqual([done.totalPaise, done.paidPaise, done.depositHeldPaise], [1_300, 1_300, 0]);
  assert.equal(done.payments.find((p) => p.kind === "deposit_refund").amountPaise, 500);
});

test("delete removes the rental; numbering continues and others cannot delete", async () => {
  const one = (await book(1, 50, 51)).data;
  const two = (await book(1, 52, 53)).data;
  assert.equal((await call(B, "DELETE", `/rentals/${one.id}`)).status, 404);
  assert.equal((await call(A, "DELETE", `/rentals/${one.id}`)).status, 200);
  assert.equal((await call(A, "GET", `/rentals/${one.id}`)).status, 404);
  const three = await book(1, 54, 55);
  assert.equal(three.status, 201);
  assert.notEqual(three.data.number, two.number);
});

test("the list with details matches each booking, one shop at a time", async () => {
  const { data } = await call(A, "GET", "/rentals?include=details&limit=50");
  assert.ok(data.length);
  for (const row of data) {
    const one = (await call(A, "GET", `/rentals/${row.id}`)).data;
    assert.equal(row.depositHeldPaise, one.depositHeldPaise);
    assert.deepEqual(row.items.map((i) => i.id).sort(), one.items.map((i) => i.id).sort());
    assert.deepEqual(row.payments.map((p) => p.id).sort(), one.payments.map((p) => p.id).sort());
  }
  assert.ok((await call(B, "GET", "/rentals?include=details")).data.every((row) => !data.some((mine) => mine.id === row.id)));
});

test("the rentals page gets filtered pages and totals, one shop at a time", async () => {
  const all = (await call(A, "GET", "/rentals?include=details&limit=50")).data;
  const { data } = await call(A, "GET", "/rentals/summary");
  assert.equal(data.all, all.length);
  assert.equal(data.matched, all.length);
  assert.equal(data.revenuePaise, all.filter((r) => r.status !== "cancelled").reduce((total, r) => total + r.totalPaise, 0));
  for (const query of ["booking=overdue", "booking=returned", "payment=paid", "search=nothing-like-this"]) {
    const list = (await call(A, "GET", `/rentals?limit=50&${query}`)).data;
    assert.equal((await call(A, "GET", `/rentals/summary?${query}`)).data.matched, list.length);
  }
  assert.equal((await call(B, "GET", "/rentals/summary")).data.revenuePaise === data.revenuePaise && data.revenuePaise > 0, false);
});

test("reminders run for due rentals without failing", async () => {
  const { reminders } = await import("../src/jobs/reminders.js");
  assert.equal(await reminders({ ...env, WHATSAPP_MODE: "" }), 0);
  assert.ok((await reminders({ ...env, WHATSAPP_MODE: "test" })) >= 0);
});