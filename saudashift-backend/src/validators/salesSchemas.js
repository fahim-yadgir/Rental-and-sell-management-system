import { z } from "zod";

const id = z.string().min(1).max(64);
const paise = z.number().int().min(0).max(10_000_000_000);
const quantity = z.number().int().min(1).max(100_000);
const method = z.enum(["cash", "upi", "card", "bank", "online"]); // recorded by hand, no gateway
const email = z.union([z.literal(""), z.string().trim().toLowerCase().pipe(z.email())]);
const lines = z.array(z.strictObject({ productId: id, quantity })).min(1).max(40)
  .refine((items) => new Set(items.map((i) => i.productId)).size === items.length, "List each product once.");

const contact = {
  name: z.string().trim().min(2).max(100),
  phone: z.union([z.literal(""), z.string().regex(/^[6-9]\d{9}$/)]),
  email, address: z.string().trim().max(300),
};
const contactCreate = { ...contact, phone: contact.phone.default(""), email: email.default(""), address: contact.address.default("") };
const some = (shape) => z.strictObject(shape).partial().refine((v) => Object.keys(v).length, "Send at least one field.");

export const salesSchemas = {
  createCustomer: z.strictObject({ ...contactCreate, whatsappConsent: z.number().int().min(0).max(1).default(0) }),
  updateCustomer: some({ ...contact, whatsappConsent: z.number().int().min(0).max(1) }),
  createSupplier: z.strictObject({ ...contactCreate, gstin: z.string().trim().max(15).default(""), contactPerson: z.string().trim().max(100).default("") }),
  updateSupplier: some({ ...contact, gstin: z.string().trim().max(15), contactPerson: z.string().trim().max(100) }),
  createSale: z.strictObject({
    branchId: id, customerId: id.optional(), items: lines,
    discountPaise: paise.default(0), paidPaise: paise.default(0), method: method.default("cash"),
    // Tax for this bill only (owner); without it the shop setting applies
    tax: z.strictObject({ enabled: z.boolean(), rateBp: z.number().int().min(0).max(5000), included: z.boolean() }).optional(),
  }),
  payment: z.strictObject({ amountPaise: paise.min(1), method }),
  returnItems: z.strictObject({ items: lines, reason: z.string().trim().min(2).max(200), refundMethod: method.default("cash") }),
  tax: z.strictObject({ enabled: z.boolean(), rateBp: z.number().int().min(0).max(5000), included: z.boolean() }),
  query: z.object({
    search: z.string().trim().max(100).default(""),
    include: z.enum(["details"]).optional(),
    balance: z.enum(["all", "outstanding", "clear"]).default("all"),
    booking: z.enum(["all", "open", "upcoming", "active", "overdue", "returned", "cancelled"]).default("all"),
    payment: z.enum(["all", "paid", "partial", "pending"]).default("all"),
    dueBy: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(), today: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).default(() => new Date().toISOString().slice(0, 10)),
    status: z.enum(["all", "paid", "partial", "pending", "cancelled"]).default("all"),
    from: z.coerce.number().int().min(0).optional(), to: z.coerce.number().int().min(0).optional(),
    limit: z.coerce.number().int().min(1).max(50).default(20), offset: z.coerce.number().int().min(0).default(0),
  }),
};