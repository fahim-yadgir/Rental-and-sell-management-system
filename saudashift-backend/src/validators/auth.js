import { z } from "zod";

const email = z.string().trim().toLowerCase().pipe(z.email().max(200));
const password = z.string().min(10).max(128);
const code = z.string().regex(/^\d{6}$/);

export const schemas = {
  register: z.strictObject({
    name: z.string().trim().min(2).max(80),
    shopName: z.string().trim().min(2).max(100),
    phone: z.string().regex(/^[6-9]\d{9}$/),
    email, password,
  }),
  verifyRegistration: z.strictObject({ email, code, password }),
  login: z.strictObject({ email, password: z.string().min(1).max(128) }),
  emailOnly: z.strictObject({ email }),
  emailCode: z.strictObject({ email, code }),
  reset: z.strictObject({ email, code, password }),
};
