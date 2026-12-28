import test, { before, after } from "node:test";
import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { getPlatformProxy } from "wrangler";
import { createDb } from "../src/db/client.js";
import * as s from "../src/db/schema/index.js";
import { cleanup } from "../src/jobs/cleanup.js";

let proxy, db, user;
const DAY = 86_400_000;
const now = Date.now();
const ago = (days) => now - days * DAY;

before(async () => {
  proxy = await getPlatformProxy({ persist: false, remoteBindings: false });
  for (const file of readdirSync("drizzle").filter((f) => f.endsWith(".sql")).sort()) {
    for (const sql of readFileSync(`drizzle/${file}`, "utf8").split("--> statement-breakpoint")) await proxy.env.DB.prepare(sql).run();
  }
  db = createDb(proxy.env.DB);
  [user] = await db.insert(s.users).values({ email: "a@x.com", name: "A", role: "owner" }).returning();
});
after(() => proxy.dispose());

test("removes only old temporary records", async () => {
  const otp = (email, expiresAt) => ({ email, purpose: "reset", codeHash: "h", expiresAt });
  await db.insert(s.otps).values([otp("old@x.com", ago(2)), otp("new@x.com", now + 60_000)]);
  const session = (tokenHash, expiresAt, revokedAt) => ({ userId: user.id, tokenHash, csrfHash: "c", expiresAt, revokedAt });
  await db.insert(s.sessions).values([session("expired", ago(8)), session("revoked", now + DAY, ago(8)), session("live", now + DAY), session("recent", ago(1))]);
  await db.insert(s.rateLimits).values([{ key: "old", windowStart: ago(2), count: 1 }, { key: "new", windowStart: now, count: 1 }]);
  const key = (name, createdAt) => ({ userId: user.id, key: name, requestHash: "", createdAt });
  await db.insert(s.idempotencyKeys).values([key("old", ago(8)), key("new", ago(1))]);

  const [shop] = await db.insert(s.shops).values({ ownerUserId: user.id, name: "S" }).returning();
  const log = (action, createdAt) => ({ shopId: shop.id, userId: user.id, action, createdAt });
  await db.insert(s.activityLogs).values([log("old", ago(91)), log("new", ago(89))]);

  assert.deepEqual(await cleanup(proxy.env, { now }), { otps: 1, sessions: 2, rateLimits: 1, idempotencyKeys: 1, activityLogs: 1 });
  assert.deepEqual((await db.select().from(s.activityLogs)).map((r) => r.action), ["new"]);
  assert.deepEqual((await db.select().from(s.otps)).map((r) => r.email), ["new@x.com"]);
  assert.deepEqual((await db.select().from(s.sessions)).map((r) => r.tokenHash).sort(), ["live", "recent"]);
  assert.deepEqual((await db.select().from(s.rateLimits)).map((r) => r.key), ["new"]);
  assert.deepEqual((await db.select().from(s.idempotencyKeys)).map((r) => r.key), ["new"]);
  assert.equal((await db.select().from(s.users)).length, 1);
});

test("works in capped batches and is safe to repeat", async () => {
  await db.insert(s.rateLimits).values([1, 2, 3, 4, 5].map((n) => ({ key: `k${n}`, windowStart: ago(3), count: 1 })));
  assert.equal((await cleanup(proxy.env, { now, size: 2, batches: 2 })).rateLimits, 4);
  assert.equal((await cleanup(proxy.env, { now, size: 2, batches: 2 })).rateLimits, 1);
  assert.equal((await cleanup(proxy.env, { now })).rateLimits, 0);
});