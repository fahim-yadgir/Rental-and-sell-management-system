import { z } from "zod";
import { MODULES } from "../utils/permissionList.js";

const permissions = z.strictObject(
  Object.fromEntries(Object.entries(MODULES).map(([module, actions]) => [
    module,
    z.strictObject(Object.fromEntries(actions.map((action) => [action, z.boolean()]))).partial(),
  ]))
).partial();

const name = z.string().trim().min(2).max(80);
const phone = z.string().regex(/^[6-9]\d{9}$/);
const branchIds = z.array(z.string().min(1)).min(1).max(100).transform((ids) => [...new Set(ids)]);

export const staffSchemas = {
  create: z.strictObject({
    name, phone, branchIds, permissions: permissions.default({}),
    email: z.string().trim().toLowerCase().pipe(z.email().max(200)),
  }),
  update: z.strictObject({ name, phone, branchIds, permissions, status: z.enum(["active", "inactive"]) })
    .partial()
    .refine((value) => Object.keys(value).length, "Send at least one field."),
};
