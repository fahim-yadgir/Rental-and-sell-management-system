import { z } from "zod";

const id = z.string().min(1).max(64);
const paise = z.number().int().min(0).max(1_000_000_000);
const quantity = z.number().int().min(1).max(1_000_000);
const product = {
  code: z.string().trim().min(1).max(40),
  name: z.string().trim().min(2).max(120),
  category: z.string().trim().max(60),
  type: z.enum(["sell", "rent", "both"]),
  salePricePaise: paise, rentPricePaise: paise, depositPaise: paise,
  expiryDate: z.union([z.literal(""), z.iso.date()]),
  // Fields the website shows that the server does not calculate with
  extra: z.strictObject({
    brand: z.string().trim().max(60),
    purchasePricePaise: paise,
    customFields: z.array(z.record(z.string().max(40), z.union([z.string().max(200), z.number()]))).max(20),
  }).partial().optional(),
};

export const catalogSchemas = {
  createProduct: z.strictObject({
    ...product,
    category: product.category.default(""),
    salePricePaise: paise.default(0), rentPricePaise: paise.default(0), depositPaise: paise.default(0),
    expiryDate: product.expiryDate.default(""),
  }),
  updateProduct: z.strictObject({ ...product, status: z.enum(["active", "inactive"]) }).partial()
    .refine((v) => Object.keys(v).length, "Send at least one field."),
  productQuery: z.object({
    search: z.string().trim().max(100).default(""), type: z.enum(["sell", "rent", "both"]).optional(),
    status: z.enum(["active", "inactive"]).default("active"),
    limit: z.coerce.number().int().min(1).max(50).default(20), offset: z.coerce.number().int().min(0).default(0),
  }),
  adjust: z.strictObject({
    branchId: id, productId: id,
    change: z.number().int().min(-1_000_000).max(1_000_000).refine((n) => n !== 0, "Change cannot be zero."),
    reason: z.string().trim().min(2).max(200),
  }),
  minStock: z.strictObject({ branchId: id, productId: id, minStock: z.number().int().min(0).max(1_000_000) }),
  transfer: z.strictObject({ fromBranchId: id, toBranchId: id, productId: id, quantity })
    .refine((v) => v.fromBranchId !== v.toBranchId, "Choose two different branches."),
  key: z.string().min(8, "Send an Idempotency-Key header.").max(100),
};
