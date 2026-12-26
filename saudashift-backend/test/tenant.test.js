import test, { before, after } from "node:test";
import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { getTableColumns, getTableName } from "drizzle-orm";
import { getPlatformProxy } from "wrangler";
import { createDb } from "../src/db/client.js";
import * as s from "../src/db/schema/index.js";
import { tenantRepository } from "../src/repositories/tenantRepository.js";

let proxy, db, A, B;
const GLOBAL = ["users", "sessions", "otps", "rate_limits", "plans", "shops", "platform_settings", "webhook_events", "idempotency_keys"];
const tables = Object.values(s);
const tenantTables = tables.filter((t) => getTableColumns(t).shopId);

// One row in every shop-owned table, in foreign key order
async function seed(tag, plan) {
  const [user] = await db.insert(s.users).values({ email: `${tag}@x.com`, name: tag, role: "owner" }).returning();
  const [shop] = await db.insert(s.shops).values({ ownerUserId: user.id, name: tag }).returning();
  const repo = tenantRepository(db, { shopId: shop.id });
  const rows = new Map();
  const add = async (table, values) => {
    const row = await repo.insert(table, values);
    rows.set(table, row);
    return row.id;
  };
  const u = user.id;
  const branchId = await add(s.branches, { name: "Main" });
  const staffId = await add(s.staff, { userId: u });
  await add(s.staffBranches, { staffId, branchId });
  await add(s.subscriptions, { planId: plan, status: "active", startsAt: 1, endsAt: 2 });
  await add(s.subscriptionPayments, { planId: plan, amountPaise: 1, status: "created", razorpayOrderId: `o-${tag}` });
  const productId = await add(s.products, { code: "P1", name: "Camera", type: "both" });
  const stock = { branchId, productId };
  await add(s.inventory, { ...stock, onHand: 5 });
  await add(s.stockMovements, { ...stock, quantity: 1, reason: "test" });
  await add(s.stockTransfers, { fromBranchId: branchId, toBranchId: branchId, productId, quantity: 1 });
  const customerId = await add(s.customers, { name: "C" });
  const supplierId = await add(s.suppliers, { name: "S" });
  await add(s.customerActivities, { branchId, customerId, type: "note", actorUserId: u });
  const bill = { branchId, number: "1", status: "open" };
  const line = { productId, quantity: 1, pricePaise: 100 };
  const saleId = await add(s.sales, { ...bill, customerId });
  await add(s.saleItems, { saleId, ...line });
  await add(s.saleReturns, { branchId, saleId, amountPaise: 1 });
  const rentalId = await add(s.rentals, { ...bill, customerId, startDate: "2027-01-01", dueDate: "2027-01-02" });
  await add(s.rentalItems, { rentalId, ...line });
  await add(s.rentalEvents, { branchId, rentalId, type: "return" });
  const purchaseId = await add(s.purchases, { ...bill, supplierId });
  await add(s.purchaseItems, { purchaseId, ...line });
  await add(s.expenses, { branchId, category: "rent", amountPaise: 1, date: "2027-01-01" });
  await add(s.payments, { branchId, direction: "in", refType: "sale", refId: saleId, amountPaise: 1, method: "cash", kind: "payment" });
  const fileId = await add(s.files, { r2Key: `k-${tag}`, type: "pdf", size: 1, uploadedBy: u });
  await add(s.invoices, { branchId, refType: "sale", refId: saleId, number: "1", fileId });
  await add(s.whatsappConfigs, { mode: "platform" });
  await add(s.whatsappTemplates, { event: "receipt", name: "r", language: "en", status: "draft" });
  await add(s.whatsappMessages, { branchId, event: "receipt", toPhone: "91", dedupeKey: "d1", status: "queued" });
  await add(s.whatsappWallets, { balancePaise: 100 });
  await add(s.whatsappWalletTransactions, { type: "recharge", amountPaise: 100, reference: `r-${tag}`, status: "done" });
  await add(s.notifications, { branchId, type: "stock", dedupeKey: "n1", message: "m" });
  await add(s.activityLogs, { userId: u, action: "login" });
  const ticketId = await add(s.supportTickets, { subject: "help" });
  await add(s.supportMessages, { ticketId, userId: u, body: "hi" });
  return { shop, repo, rows, branchId, productId, customerId };
}

before(async () => {
  proxy = await getPlatformProxy({ persist: false, remoteBindings: false });
  const d1 = proxy.env.DB;
  for (const file of readdirSync("drizzle").filter((f) => f.endsWith(".sql")).sort()) {
    for (const sql of readFileSync(`drizzle/${file}`, "utf8").split("--> statement-breakpoint")) {
      await d1.prepare(sql).run();
    }
  }
  db = createDb(d1);
  const [plan] = await db.insert(s.plans).values({ name: "Test plan" }).returning();
  A = await seed("a", plan.id);
  B = await seed("b", plan.id);
});
after(() => proxy.dispose());

test("every table is either shop-owned or a listed platform table", () => {
  const other = tables.filter((t) => !getTableColumns(t).shopId).map(getTableName);
  assert.deepEqual(other.sort(), [...GLOBAL].sort());
  assert.deepEqual(tenantTables.filter((t) => !A.rows.has(t)).map(getTableName), []);
});

for (const table of tenantTables) {
  test(`shop A cannot reach shop B: ${getTableName(table)}`, async () => {
    const victim = B.rows.get(table);
    assert.deepEqual((await A.repo.list(table)).map((r) => r.shopId), [A.shop.id]);
    assert.equal(await A.repo.get(table, victim.id), null);
    assert.equal(await A.repo.update(table, victim.id, { createdAt: 0, updatedAt: 0 }), null);
    assert.equal(await A.repo.remove(table, victim.id), false);
    assert.deepEqual(await B.repo.get(table, victim.id), victim);
  });
}

const dbError = (promise, pattern) => assert.rejects(promise, (e) => pattern.test(`${e.message} ${e.cause?.message ?? ""}`));

test("a shopId sent by the client is ignored", async () => {
  const row = await A.repo.insert(s.customers, { name: "X", shopId: B.shop.id });
  assert.equal(row.shopId, A.shop.id);
  assert.equal((await A.repo.update(s.customers, row.id, { shopId: B.shop.id, name: "Y" })).shopId, A.shop.id);
});

test("the database rejects links to another shop's records", async () => {
  const fk = /FOREIGN KEY/i;
  await dbError(A.repo.insert(s.inventory, { branchId: A.branchId, productId: B.productId }), fk);
  await dbError(A.repo.insert(s.expenses, { branchId: B.branchId, category: "x", amountPaise: 1, date: "2027-01-01" }), fk);
  await dbError(A.repo.update(s.sales, A.rows.get(s.sales).id, { customerId: B.customerId }), fk);
});

test("staff only see their assigned branches", async () => {
  const second = await A.repo.insert(s.branches, { name: "Second" });
  const staffRepo = tenantRepository(db, { shopId: A.shop.id, branchIds: [second.id] });
  assert.equal((await staffRepo.list(s.sales)).length, 0);
  assert.equal(await staffRepo.get(s.sales, A.rows.get(s.sales).id), null);
  await assert.rejects(staffRepo.insert(s.expenses, { branchId: A.branchId, category: "x", amountPaise: 1, date: "2027-01-01" }), { code: "BRANCH_DENIED" });
  const none = tenantRepository(db, { shopId: A.shop.id, branchIds: [] });
  assert.equal((await none.list(s.sales)).length, 0);
});

test("stock and wallet cannot go negative", async () => {
  await dbError(A.repo.update(s.inventory, A.rows.get(s.inventory).id, { onHand: -1 }), /CHECK/i);
  await dbError(A.repo.update(s.whatsappWallets, A.rows.get(s.whatsappWallets).id, { balancePaise: -1 }), /CHECK/i);
});

test("there is no repository without a shop", () => {
  assert.throws(() => tenantRepository(db, {}), { code: "NO_TENANT" });
});

test("database queries live only in repositories", () => {
  const files = readdirSync("src", { recursive: true }).filter((f) => f.endsWith(".js") && !/^(db|repositories)[\\/]/.test(f));
  // Repository methods may be called anywhere; raw database access may not
  const raw = /from "drizzle-orm|\bdb\.(select|insert|update|delete|batch|run)\(|\.prepare\(/;
  for (const file of files) assert.doesNotMatch(readFileSync(`src/${file}`, "utf8"), raw, file);
});
