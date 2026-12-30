import { getCookie, setCookie } from "hono/cookie";
import { createDb } from "../db/client.js";
import { authRepository } from "../repositories/authRepository.js";
import { safeEqual, sha256 } from "../utils/crypto.js";
import { AppError } from "../utils/http.js";
import { sessionSeconds } from "../services/authService.js";

export const cookieName = (env) => (env.APP_ENV === "development" ? "sid" : "__Host-sid");

export const cookieOptions = (env) => ({ path: "/", httpOnly: true, sameSite: "Lax", secure: env.APP_ENV !== "development" });
export const setSessionCookie = (c, token, maxAge) => setCookie(c, cookieName(c.env), token, { ...cookieOptions(c.env), maxAge });

export async function requireAuth(c, next) {
  const token = getCookie(c, cookieName(c.env));
  const repo = authRepository(createDb(c.env.DB));
  const found = token && (await repo.sessionByHash(await sha256(token)));
  if (!found || found.user.status !== "active") throw new AppError(401, "UNAUTHENTICATED", "Please sign in.");

  if (!["GET", "HEAD", "OPTIONS"].includes(c.req.method)) {
    const sent = c.req.header("X-CSRF-Token") ?? "";
    if (!safeEqual(await sha256(sent), found.session.csrfHash)) {
      throw new AppError(403, "BAD_CSRF", "Security token is missing or invalid.");
    }
  }

  // The shop and branches come from the database, never from the request
  const { user } = found;
  if (user.role === "owner") {
    const shop = await repo.shopOfOwner(user.id);
    if (!shop || shop.status !== "active") throw new AppError(403, "SHOP_INACTIVE", "This shop is not active.");
    c.set("tenant", { shopId: shop.id, branchIds: null });
  }
  if (user.role === "staff") {
    const member = await repo.staffOfUser(user.id);
    if (!member || member.shop.status !== "active") throw new AppError(403, "SHOP_INACTIVE", "Your access is not active.");
    c.set("tenant", {
      shopId: member.shop.id,
      branchIds: await repo.branchIdsOfStaff(member.shop.id, member.staff.id),
      permissions: member.staff.permissions,
    });
  }

  // Owners and staff: using the app pushes the expiry forward, at most one write a day
  const ttl = sessionSeconds(user.role);
  if (user.role !== "super_admin" && found.session.expiresAt < Date.now() + (ttl - 86_400) * 1000) {
    await repo.extendSession(found.session.id, Date.now() + ttl * 1000);
    setSessionCookie(c, token, ttl);
  }

  c.set("user", user);
  c.set("sessionId", found.session.id);
  c.set("token", token);
  await next();
}

export const requireRole = (...roles) => async (c, next) => {
  if (!roles.includes(c.get("user")?.role)) throw new AppError(403, "FORBIDDEN", "You do not have access.");
  await next();
};