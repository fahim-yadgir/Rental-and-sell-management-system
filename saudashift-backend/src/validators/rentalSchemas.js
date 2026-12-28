import { z } from "zod";

const id = z.string().min(1).max(64);
const paise = z.number().int().min(0).max(10_000_000_000);
const method = z.enum(["cash", "upi", "card", "bank", "online"]);
const lines = z.array(z.strictObject({ productId: id, quantity: z.number().int().min(1).max(100_000) })).min(1).max(40)
  .refine((items) => new Set(items.map((i) => i.productId)).size === items.length, "List each product once.");

// A booking may set its own daily price (owner only)
const billTax = z.strictObject({ enabled: z.boolean(), rateBp: z.number().int().min(0).max(5000), included: z.boolean() }).optional();
const priced = z.array(z.strictObject({ productId: id, quantity: z.number().int().min(1).max(100_000), pricePaise: paise.optional() })).min(1).max(40)
  .refine((items) => new Set(items.map((i) => i.productId)).size === items.length, "List each product once.");

export const rentalSchemas = {
  update: z.strictObject({
    customerId: id, startDate: z.iso.date(), dueDate: z.iso.date(), items: priced,
    discountPaise: paise.default(0), depositPaise: paise, tax: billTax, refundMethod: method.default("cash"),
  }),
  create: z.strictObject({
    branchId: id, customerId: id, startDate: z.iso.date(), dueDate: z.iso.date(), items: priced,
    discountPaise: paise.default(0), paidPaise: paise.default(0), depositPaise: paise.optional(), depositPaidPaise: paise.default(0), method: method.default("cash"), tax: billTax,
  }),
  payment: z.strictObject({ amountPaise: paise.min(1), method, kind: z.enum(["rent", "deposit"]).default("rent") }),
  extend: z.strictObject({ dueDate: z.iso.date() }),
  returns: z.strictObject({ items: lines, damagePaise: paise.default(0), lateFeePaise: paise.optional(), keepDepositPaise: paise.default(0), refundMethod: method.default("cash") }),
  cancel: z.strictObject({ refundMethod: method.default("cash") }),
  settings: z.strictObject({ lateFeePaisePerDay: paise.max(10_000_000), graceDays: z.number().int().min(0).max(30) }),
};