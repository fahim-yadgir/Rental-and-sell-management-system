import { z } from "zod";

const id = z.string().min(1).max(64);
const paise = z.number().int().min(0).max(10_000_000_000);
const method = z.enum(["cash", "upi", "card", "bank", "online"]); // recorded by hand, no gateway
const date = z.iso.date();
// Expenses accept any method name. "deposit" is reserved: it is left out of the money totals.
const codes = { cash: "cash", online: "online", upi: "upi", card: "card", bank: "bank", "bank transfer": "bank" };
const anyMethod = z.string().trim().min(1).max(40)
  .transform((value) => codes[value.toLowerCase()] ?? value)
  .refine((value) => value.toLowerCase() !== "deposit", "This payment method name is reserved.");
const page = { limit: z.coerce.number().int().min(1).max(50).default(20), offset: z.coerce.number().int().min(0).default(0) };
const period = { from: date.optional(), to: date.optional() };
const expense = {
  branchId: id, category: z.string().trim().min(2).max(60), amountPaise: paise.min(1), date,
  title: z.string().trim().max(150), reference: z.string().trim().max(100), notes: z.string().trim().max(2000),
  productId: id.nullable(), method: anyMethod,
};

// Payments typed in by hand, not tied to a bill
const manual = {
  direction: z.enum(["in", "out"]), amountPaise: paise.min(1), method: anyMethod,
  kind: z.enum(["payment", "supplier", "refund"]),
  party: z.string().trim().max(100), reference: z.string().trim().max(100), notes: z.string().trim().max(500),
};

export const ledgerSchemas = {
  createPurchase: z.strictObject({
    branchId: id, supplierId: id,
    items: z.array(z.strictObject({ productId: id, quantity: z.number().int().min(1).max(100_000), costPaise: paise }))
      .min(1).max(40).refine((items) => new Set(items.map((i) => i.productId)).size === items.length, "List each product once."),
    date: date.optional(), discountPaise: paise.default(0), taxPaise: paise.default(0), paidPaise: paise.default(0), method: anyMethod.default("cash"),
  }),
  supplierPayment: z.strictObject({ amountPaise: paise.min(1), method: anyMethod }),
  cancel: z.strictObject({ refundMethod: anyMethod.default("cash") }),
  createExpense: z.strictObject({
    ...expense, title: expense.title.default(""), reference: expense.reference.default(""), notes: expense.notes.default(""),
    productId: expense.productId.default(null), method: anyMethod.default("cash"),
  }),
  updateExpense: z.strictObject(expense).omit({ branchId: true }).partial().refine((v) => Object.keys(v).length, "Send at least one field."),
  manualPayment: z.strictObject({
    branchId: id, ...manual, party: manual.party.default(""), reference: manual.reference.default(""),
    notes: manual.notes.default(""), date: date.optional(), kind: manual.kind.default("payment"),
  }),
  updatePayment: z.strictObject(manual).extend({ date }).partial().refine((v) => Object.keys(v).length, "Send at least one field."),
  list: z.object({
    ...page, ...period, include: z.enum(["details"]).optional(),
    category: z.string().trim().max(60).optional(), method: z.string().trim().max(40).optional(),
    search: z.string().trim().max(100).default(""), status: z.enum(["all", "paid", "partial", "pending", "cancelled"]).default("all"),
  }),
  payments: z.object({
    ...page, ...period, include: z.enum(["details"]).optional(), method: anyMethod.optional(), direction: z.enum(["in", "out"]).optional(),
    refType: z.enum(["sale", "rental", "purchase", "expense", "manual"]).optional(),
    unverified: z.enum(["1"]).optional(),
  }),
};