import { bodyLimit } from "hono/body-limit";
import { cors } from "hono/cors";
import { fail } from "../utils/http.js";

const SAFE = new Set(["GET", "HEAD", "OPTIONS"]);

export const corsPolicy = (c, next) =>
  cors({
    origin: c.env.FRONTEND_ORIGIN,
    credentials: true,
    allowMethods: ["GET", "POST", "PUT", "PATCH", "DELETE"],
    allowHeaders: ["Content-Type", "X-CSRF-Token", "Idempotency-Key"],
  })(c, next);

// Changes must come from our own frontend. Webhooks are exempt because they
// are verified by signature. Session CSRF tokens are added in Phase 3.
export async function originCheck(c, next) {
  const exempt = c.req.path.startsWith("/api/v1/webhooks/");
  if (!SAFE.has(c.req.method) && !exempt && c.req.header("Origin") !== c.env.FRONTEND_ORIGIN) {
    return fail(c, 403, "BAD_ORIGIN", "Request origin is not allowed.");
  }
  await next();
}

export const limitBody = bodyLimit({
  maxSize: 100 * 1024,
  onError: (c) => fail(c, 413, "BODY_TOO_LARGE", "Request body is too large."),
});
