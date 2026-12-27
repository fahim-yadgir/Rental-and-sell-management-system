import { z } from "zod";

const id = z.string().min(1).max(64);
const paise = z.number().int().min(0).max(10_000_000_000);
const method = z.enum(["cash", "upi", "card", "bank", "online"]); // recorded by hand, no gateway
const note = z.string().trim().max(200);
const date = z.iso.date();
const page = { limit: z.coerce.number().int().min(1).max(50).default(20), offset: z.coerce.number().int().min(0).default(0) };
const period = { from: date.optional(), to: date.optional() };
const expense = { branchId: id, category: z.string().trim().min(2).max(60), amountPaise: paise.min(1), date, note, method };

export const ledgerSchemas = {
  createPurchase: z.strictObject({
    branchId: id, supplierId: id,
    items: z.array(z.strictObject({ productId: id, quantity: z.number().int().min(1).max(100_000), costPaise: paise }))
      .min(1).max(40).refine((items) => new Set(items.map((i) => i.productId)).size === items.length, "List each product once."),
    discountPaise: paise.default(0), taxPaise: paise.default(0), paidPaise: paise.default(0), method: method.default("cash"),
  }),
  supplierPayment: z.strictObject({ amountPaise: paise.min(1), method }),
  cancel: z.strictObject({ refundMethod: method.default("cash") }),
  createExpense: z.strictObject({ ...expense, note: note.default(""), method: method.default("cash") }),
  updateExpense: z.strictObject(expense).omit({ branchId: true }).partial().refine((v) => Object.keys(v).length, "Send at least one field."),
  manualPayment: z.strictObject({ branchId: id, direction: z.enum(["in", "out"]), amountPaise: paise.min(1), method, note: note.min(2) }),
  list: z.object({ ...page, ...period }),
  payments: z.object({
    ...page, ...period, method: method.optional(), direction: z.enum(["in", "out"]).optional(),
    refType: z.enum(["sale", "rental", "purchase", "expense", "manual"]).optional(),
    unverified: z.enum(["1"]).optional(),
  }),
};
