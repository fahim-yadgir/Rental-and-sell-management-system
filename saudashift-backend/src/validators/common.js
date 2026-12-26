import { AppError } from "../utils/http.js";

export async function readBody(c, schema) {
  const body = await c.req.json().catch(() => {
    throw new AppError(400, "BAD_JSON", "Send a valid JSON body.");
  });
  return schema.parse(body);
}
