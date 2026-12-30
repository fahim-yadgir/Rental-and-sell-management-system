import { Hono } from "hono";
import { deleteCookie } from "hono/cookie";
import { createDb } from "../db/client.js";
import { cookieName, cookieOptions, requireAuth, setSessionCookie } from "../middleware/auth.js";
import { authRepository } from "../repositories/authRepository.js";
import { authService, publicUser } from "../services/authService.js";
import { enforceLimit } from "../services/limits.js";
import { AppError, ok } from "../utils/http.js";
import { schemas } from "../validators/auth.js";

export const auth = new Hono();

const service = (c) => authService({
  env: c.env,
  repo: authRepository(createDb(c.env.DB)),
  // Email is sent after the response, so timing does not reveal accounts
  background: (promise) => c.executionCtx.waitUntil(promise.catch((e) => console.error("Email failed:", e.message))),
});

function signedIn(c, result) {
  if (!result.token) return ok(c, result);
  const { token, maxAge, ...data } = result;
  setSessionCookie(c, token, maxAge);
  return ok(c, data);
}

// Public POST: per-IP limit, validation, then the handler
const post = (path, schema, handler) => auth.post(path, async (c) => {
  const ip = c.req.header("CF-Connecting-IP") ?? "local";
  await enforceLimit(authRepository(createDb(c.env.DB)), `auth-ip:${ip}`, 30, 900);
  const body = await c.req.json().catch(() => {
    throw new AppError(400, "BAD_JSON", "Send a valid JSON body.");
  });
  return handler(c, schemas[schema].parse(body), service(c));
});

const sent = (c) => ok(c, { message: "If the details are valid, a code has been emailed." }, 202);

post("/register", "register", async (c, body, s) => { await s.register(body); return sent(c); });
post("/register/verify", "verifyRegistration", async (c, body, s) => signedIn(c, await s.verifyRegistration(body)));
post("/login", "login", async (c, body, s) => signedIn(c, await s.login(body)));
post("/login/verify", "emailCode", async (c, body, s) => signedIn(c, await s.verifyAdmin(body)));
post("/otp/request", "emailOnly", async (c, body, s) => { await s.requestCode(body); return sent(c); });
post("/otp/verify", "emailCode", async (c, body, s) => signedIn(c, await s.verifyCode(body)));

auth.get("/me", requireAuth, async (c) =>
  ok(c, {
    user: publicUser(c.get("user")),
    csrfToken: await service(c).csrfFor(c.get("token")),
    branchIds: c.get("tenant")?.branchIds ?? null,
    permissions: c.get("tenant")?.permissions ?? null,
  })
);
auth.post("/logout", requireAuth, async (c) => {
  await authRepository(createDb(c.env.DB)).revokeSession(c.get("sessionId"));
  deleteCookie(c, cookieName(c.env), cookieOptions(c.env));
  return ok(c, { message: "Signed out." });
});

// For a lost phone: ends this person's sessions on every device
auth.post("/logout-all", requireAuth, async (c) => {
  await authRepository(createDb(c.env.DB)).revokeAllSessions(c.get("user").id);
  deleteCookie(c, cookieName(c.env), cookieOptions(c.env));
  return ok(c, { message: "Signed out on all devices." });
});