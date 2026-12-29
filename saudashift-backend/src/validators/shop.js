import { z } from "zod";

const name = z.string().trim().min(2).max(100);
const address = z.string().trim().max(300);
const phone = z.union([z.literal(""), z.string().regex(/^[6-9]\d{9}$/)]);
const gstin = z.union([z.literal(""), z.string().trim().toUpperCase().pipe(z.string().regex(/^\d{2}[A-Z0-9]{13}$/))]);
// Printed on bills; used by staff and by the owner on any device
const bill = z.strictObject({
  email: z.string().trim().max(200), city: z.string().trim().max(100), state: z.string().trim().max(100),
  pincode: z.string().trim().max(10), footer: z.string().trim().max(500), taxLabel: z.string().trim().max(20), showGst: z.boolean(),
}).partial();
const some = (schema) => schema.refine((value) => Object.keys(value).length, "Send at least one field.");

export const shopSchemas = {
  logo: z.strictObject({ logo: z.string().max(90_000).regex(/^data:image\/(png|jpeg);base64,[A-Za-z0-9+\/=]+$/) }),
  updateShop: some(z.strictObject({ name, address, phone, gstin, bill }).partial()),
  createBranch: z.strictObject({ name, address: address.default(""), phone: phone.default("") }),
  updateBranch: some(z.strictObject({ name, address, phone }).partial()),
  adminCreate: z.strictObject({
    shopName: name, ownerName: name, phone: z.string().regex(/^[6-9]\d{9}$/),
    email: z.string().trim().toLowerCase().pipe(z.email().max(200)),
  }),
  adminUpdate: some(z.strictObject({ status: z.enum(["active", "suspended"]), staffLimit: z.number().int().min(0).max(1000).nullable() }).partial()),
  adminQuery: z.object({
    search: z.string().trim().max(100).default(""), status: z.enum(["active", "suspended"]).optional(),
    limit: z.coerce.number().int().min(1).max(100).default(20), offset: z.coerce.number().int().min(0).default(0),
  }),
};