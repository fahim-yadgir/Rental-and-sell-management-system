import { HTTPException } from "hono/http-exception";
import { ZodError } from "zod";
import { AppError, fail } from "../utils/http.js";

export const notFound = (c) => fail(c, 404, "NOT_FOUND", "Route not found.");

export function onError(error, c) {
  if (error instanceof AppError) return fail(c, error.status, error.code, error.message, error.details);
  if (error instanceof ZodError) {
    const details = error.issues.map((i) => ({ field: i.path.join("."), message: i.message }));
    return fail(c, 400, "VALIDATION_ERROR", "Check the submitted data.", details);
  }
  if (error instanceof HTTPException) return fail(c, error.status, "HTTP_ERROR", error.message);

  const cause = `${error.message} ${error.cause?.message ?? ""}`;
  if (/UNIQUE constraint/i.test(cause)) return fail(c, 409, "ALREADY_EXISTS", "That value is already in use.");
  if (/FOREIGN KEY constraint/i.test(cause)) return fail(c, 409, "IN_USE", "This record is linked to other records.");

  // Log details on the server only
  console.error(c.get("requestId"), error);
  return fail(c, 500, "INTERNAL_ERROR", "Something went wrong.");
}
