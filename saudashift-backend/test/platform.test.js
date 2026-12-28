import test, { before, after } from "node:test";
import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { getPlatformProxy } from "wrangler";
import { app } from "../src/app.js";
import { createDb } from "../src/db/client.js";
import * as s from "../src/db/schema/index.js";
import { authRepository } from "../src/repositories/authRepository.js";
import { hmac, sha256 } from "../src/utils/crypto.js";

let proxy, env, db, A, B, admin, ticket;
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

test("an owner raises a ticket that another shop cannot see", async () => {
  const made = await call(A, "POST", "/support/tickets", { subject: "Printer", message: "Bill does not print" });
  assert.equal(made.status, 201);
  ticket = made.data.id;
  assert.equal((await call(B, "GET", `/support/tickets/${ticket}`)).status, 404);
  assert.equal((await call(B, "POST", `/support/tickets/${ticket}/messages`, { message: "hi there" })).status, 404);
  assert.deepEqual((await call(B, "GET", "/support/tickets")).data, []);
});

test("the admin replies and resolves; an owner reply reopens", async () => {
  assert.equal((await call(admin, "POST", `/admin/tickets/${ticket}/messages`, { message: "Try again now" })).status, 200);
  assert.equal((await call(admin, "PATCH", `/admin/tickets/${ticket}`, { status: "resolved" })).data.status, "resolved");
  const seen = (await call(A, "GET", `/support/tickets/${ticket}`)).data;
  assert.deepEqual(seen.messages.map((m) => m.body).sort(), ["Bill does not print", "Try again now"]);
  const again = await call(A, "POST", `/support/tickets/${ticket}/messages`, { message: "Still broken" });
  assert.equal(again.data.status, "open");
});

test("admin figures are correct and closed to owners", async () => {
  await db.insert(s.subscriptions).values({ shopId: A.shopId, planId: "plan_plus", status: "active", startsAt: 0, endsAt: Date.now() + 60_000 });
  const pay = { shopId: A.shopId, planId: "plan_plus" };
  await db.insert(s.subscriptionPayments).values([
    { ...pay, amountPaise: 99_900, status: "paid", razorpayOrderId: "o1" },
    { ...pay, amountPaise: 5, status: "created", razorpayOrderId: "o2" },
  ]);
  const overview = (await call(admin, "GET", "/admin/overview")).data;
  assert.deepEqual([overview.shops, overview.owners, overview.openTickets, overview.revenuePaise], [2, 2, 1, 99_900]);
  assert.equal((await call(admin, "GET", "/admin/revenue")).data.months[0].paise, 99_900);
  assert.equal((await call(admin, "GET", "/admin/subscriptions")).data[0].planName, "Plus");
  assert.equal((await call(admin, "GET", "/admin/settings")).data.trialDays, 14);
  assert.equal((await call(admin, "GET", "/admin/activity")).status, 200);
  for (const path of ["overview", "revenue", "activity", "tickets", "subscriptions", "settings"]) {
    assert.equal((await call(A, "GET", `/admin/${path}`)).status, 403, path);
  }
});
