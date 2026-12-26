import { z } from "zod";

const plan = {
  name: z.string().trim().min(2).max(50),
  pricePaise: z.number().int().min(0).max(100_000_000),
  staffLimit: z.number().int().min(0).max(1000),
  branchLimit: z.number().int().min(0).max(1000),
  features: z.array(z.enum(["alerts", "whatsapp"])),
  active: z.number().int().min(0).max(1),
};

export const planSchemas = {
  create: z.strictObject(plan),
  update: z.strictObject(plan).partial().refine((v) => Object.keys(v).length, "Send at least one field."),
  assign: z.strictObject({ planId: z.string().min(1), status: z.enum(["trial", "active"]), days: z.number().int().min(1).max(730) }),
  trial: z.strictObject({ planId: z.string().min(1) }),
  settings: z.strictObject({ trialDays: z.number().int().min(1).max(90) }),
};
