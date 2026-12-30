import { hashPassword, hmac, otpCode, randomToken, safeEqual, sha256, verifyPassword } from "../utils/crypto.js";
import { AppError } from "../utils/http.js";
import { sendOtpEmail } from "../integrations/brevo.js";
import { enforceLimit } from "./limits.js";

// Super Admin: 12 hours. Owners and staff stay signed in, up to the browser's 400-day cookie limit
export const sessionSeconds = (role) => (role === "super_admin" ? 12 * 60 * 60 : 400 * 24 * 60 * 60);
const badLogin = () => new AppError(401, "BAD_CREDENTIALS", "Email or password is incorrect.");
const badCode = () => new AppError(401, "BAD_CODE", "The code is wrong or has expired.");

export function authService({ env, repo, background }) {
  const pepper = env.AUTH_PEPPER;
  if (!pepper || pepper.length < 32) throw new AppError(500, "CONFIG", "Server is not configured.");
  const codeHash = (email, purpose, code) => hmac(pepper, `${email}|${purpose}|${code}`);

  // Every caller uses this, whether or not the account exists
  const limitCodes = async (email) => {
    await enforceLimit(repo, `code-wait:${email}`, 1, 60);
    await enforceLimit(repo, `code-hour:${email}`, 5, 3600);
  };

  async function sendCode(email, purpose) {
    const code = otpCode();
    await repo.replaceOtp({ email, purpose, codeHash: await codeHash(email, purpose, code), expiresAt: Date.now() + 600_000 });
    const send = env.MAILER ?? sendOtpEmail; // MAILER is injected by tests
    background(send(env, email, code, purpose));
  }

  async function checkCode(email, purpose, code) {
    const row = await repo.tryOtp(email, purpose, 5);
    if (!row || !safeEqual(row.codeHash, await codeHash(email, purpose, code)) || !(await repo.consumeOtp(row.id))) {
      throw badCode();
    }
  }

  const csrfFor = (token) => hmac(pepper, `csrf:${token}`);

  async function startSession(user) {
    const token = randomToken();
    const csrfToken = await csrfFor(token);
    await repo.createSession({
      userId: user.id, tokenHash: await sha256(token), csrfHash: await sha256(csrfToken),
      expiresAt: Date.now() + sessionSeconds(user.role) * 1000,
    });
    return { token, csrfToken, user: publicUser(user), maxAge: sessionSeconds(user.role) };
  }

  return {
    csrfFor,

    // Owners and staff have no password: the emailed code is the login
    async register({ email, ...details }) {
      await limitCodes(email);
      const existing = await repo.userByEmail(email);
      if (!existing) await repo.createOwner({ ...details, email, passwordHash: "" });
      else if (existing.status === "pending") await repo.replacePendingOwner(existing.id, { ...details, passwordHash: "" });
      if (!existing || existing.status === "pending") await sendCode(email, "register");
    },

    async verifyRegistration({ email, code }) {
      const user = await repo.userByEmail(email);
      if (user?.status !== "pending") throw badCode();
      await checkCode(email, "register", code);
      await repo.updateUser(user.id, { status: "active" });
      return startSession({ ...user, status: "active" });
    },

    // Passwords are for the Super Admin only
    async login({ email, password }) {
      await enforceLimit(repo, `login:${email}`, 5, 900);
      const user = await repo.userByEmail(email);
      const match = await verifyPassword(password, pepper, user?.passwordHash);
      if (!match || user.status !== "active" || user.role !== "super_admin") throw badLogin();
      await limitCodes(email);
      await sendCode(email, "admin_login");
      return { otpRequired: true };
    },

    // Only a correct password creates an admin_login code
    async verifyAdmin({ email, code }) {
      await checkCode(email, "admin_login", code);
      const user = await repo.userByEmail(email);
      if (user?.role !== "super_admin" || user.status !== "active") throw badCode();
      return startSession(user);
    },

    async requestCode({ email }) {
      await limitCodes(email);
      if (await codeUser(email)) await sendCode(email, "login");
    },
    async verifyCode({ email, code }) {
      // Lockout for owners and staff alike: 5 tries in 15 minutes
      await enforceLimit(repo, `code-try:${email}`, 5, 900);
      await checkCode(email, "login", code);
      const user = await codeUser(email);
      if (!user) throw badCode();
      return startSession(user);
    },
  };

  // Active owners, and active staff of a shop
  async function codeUser(email) {
    const user = await repo.userByEmail(email);
    if (user?.status !== "active") return null;
    if (user.role === "owner") return user;
    return user.role === "staff" && (await repo.staffOfUser(user.id)) ? user : null;
  }
}

export const publicUser = ({ id, name, email, role }) => ({ id, name, email, role });