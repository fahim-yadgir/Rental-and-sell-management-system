import { Hono } from "hono";
import { createDb } from "../db/client.js";
import { requireAuth, requireRole } from "../middleware/auth.js";
import { requirePermission } from "../middleware/permissions.js";
import { ledgerRepository } from "../repositories/ledgerRepository.js";
import { tenantRepository } from "../repositories/tenantRepository.js";
import { ledgerService } from "../services/ledgerService.js";
import { ok } from "../utils/http.js";
import { catalogSchemas } from "../validators/catalogSchemas.js";
import { readBody } from "../validators/common.js";
import { ledgerSchemas } from "../validators/ledgerSchemas.js";

const service = (c) => {
  const db = createDb(c.env.DB);
  const tenant = c.get("tenant");
  return ledgerService({ ledger: ledgerRepository(db, tenant), repo: tenantRepository(db, tenant), user: c.get("user") });
};
const key = (c) => catalogSchemas.key.parse(c.req.header("Idempotency-Key") ?? "");
const query = (c, schema) => ledgerSchemas[schema].parse(c.req.query());
const body = (c, schema) => readBody(c, ledgerSchemas[schema]);
const shopUser = [requireAuth, requireRole("owner", "staff")];
const ownerOnly = requireRole("owner");

export const purchaseRoutes = new Hono();
purchaseRoutes.use(...shopUser);
const purchases = (action) => requirePermission("purchases", action);
purchaseRoutes.get("/", purchases("view"), async (c) => ok(c, await service(c).purchases(query(c, "list"))));
purchaseRoutes.get("/summary", purchases("view"), async (c) => ok(c, await service(c).purchaseSummary(query(c, "list"))));
purchaseRoutes.get("/suppliers/:id", purchases("view"), async (c) => ok(c, await service(c).supplierBalance(c.req.param("id"))));
purchaseRoutes.get("/:id", purchases("view"), async (c) => ok(c, await service(c).purchase(c.req.param("id"))));
purchaseRoutes.post("/", purchases("create"), async (c) =>
  ok(c, await service(c).createPurchase(key(c), await body(c, "createPurchase")), 201));
purchaseRoutes.post("/suppliers/:id/payments", purchases("edit"), async (c) =>
  ok(c, await service(c).paySupplierTotal(key(c), c.req.param("id"), await body(c, "supplierPayment"))));
purchaseRoutes.post("/:id/payments", purchases("edit"), async (c) =>
  ok(c, await service(c).paySupplier(key(c), c.req.param("id"), await body(c, "supplierPayment"))));
purchaseRoutes.post("/:id/cancel", ownerOnly, async (c) =>
  ok(c, await service(c).cancelPurchase(key(c), c.req.param("id"), await body(c, "cancel"))));

export const expenseRoutes = new Hono();
expenseRoutes.use(...shopUser);
const expenses = (action) => requirePermission("expenses", action);
expenseRoutes.get("/", expenses("view"), async (c) => ok(c, await service(c).expenses(query(c, "list"))));
expenseRoutes.get("/summary", expenses("view"), async (c) => ok(c, await service(c).expenseSummary(query(c, "list"))));
expenseRoutes.post("/", expenses("create"), async (c) =>
  ok(c, await service(c).createExpense(key(c), await body(c, "createExpense")), 201));
expenseRoutes.patch("/:id", expenses("edit"), async (c) =>
  ok(c, await service(c).updateExpense(c.req.param("id"), await body(c, "updateExpense"))));
expenseRoutes.delete("/:id", ownerOnly, async (c) => ok(c, await service(c).deleteExpense(c.req.param("id"))));

export const ledgerPaymentRoutes = new Hono();
ledgerPaymentRoutes.get("/", ...shopUser, requirePermission("payments", "view"), async (c) =>
  ok(c, await service(c).payments(query(c, "payments"))));
ledgerPaymentRoutes.post("/", ...shopUser, requirePermission("payments", "create"), async (c) =>
  ok(c, await service(c).manualPayment(key(c), await body(c, "manualPayment")), 201));
ledgerPaymentRoutes.patch("/:id", ...shopUser, ownerOnly, async (c) =>
  ok(c, await service(c).updatePayment(c.req.param("id"), await body(c, "updatePayment"))));
ledgerPaymentRoutes.delete("/:id", ...shopUser, ownerOnly, async (c) => ok(c, await service(c).deletePayment(c.req.param("id"))));