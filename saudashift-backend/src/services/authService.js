import { hashPassword, hmac, otpCode, randomToken, safeEqual, sha256, verifyPassword } from "../utils/crypto.js";
import { AppError } from "../utils/http.js";
import { sendOtpEmail } from "../integrations/brevo.js";
import { enforceLimit } from "./limits.js";

export const SESSION_SECONDS = 7 * 24 * 60 * 60;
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
      expiresAt: Date.now() + SESSION_SECONDS * 1000,
    });
    return { token, csrfToken, user: publicUser(user) };
  }

  return {
    csrfFor,

    async register({ password, email, ...details }) {
      await limitCodes(email);
      const passwordHash = await hashPassword(password, pepper);
      const existing = await repo.userByEmail(email);
      if (!existing) await repo.createOwner({ ...details, email, passwordHash });
      else if (existing.status === "pending") await repo.replacePendingOwner(existing.id, { ...details, passwordHash });
      if (!existing || existing.status === "pending") await sendCode(email, "register");
    },

    // The password is asked again, so someone else's registration cannot set it
    async verifyRegistration({ email, code, password }) {
      const user = await repo.userByEmail(email);
      const match = await verifyPassword(password, pepper, user?.passwordHash);
      if (user?.status !== "pending" || !match) throw badCode();
      await checkCode(email, "register", code);
      await repo.updateUser(user.id, { status: "active" });
      return startSession({ ...user, status: "active" });
    },

    async login({ email, password }) {
      await enforceLimit(repo, `login:${email}`, 5, 900);
      const user = await repo.userByEmail(email);
      const match = await verifyPassword(password, pepper, user?.passwordHash);
      if (!match || user.status !== "active" || user.role === "staff") throw badLogin();
      if (user.role !== "super_admin") return startSession(user);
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

    async requestStaffCode({ email }) {
      await limitCodes(email);
      const user = await repo.userByEmail(email);
      if (user?.role === "staff" && user.status === "active" && (await repo.staffOfUser(user.id))) {
        await sendCode(email, "staff_login");
      }
    },
    async verifyStaff({ email, code }) {
      await checkCode(email, "staff_login", code);
      const user = await repo.userByEmail(email);
      if (user?.role !== "staff" || user.status !== "active" || !(await repo.staffOfUser(user.id))) throw badCode();
      return startSession(user);
    },

    // Super Admin is excluded: an emailed reset would remove the second factor
    async forgotPassword({ email }) {
      await limitCodes(email);
      const user = await repo.userByEmail(email);
      if (user?.role === "owner" && user.status === "active") await sendCode(email, "reset");
    },
    async resetPassword({ email, code, password }) {
      await checkCode(email, "reset", code);
      const user = await repo.userByEmail(email);
      if (user?.role !== "owner") throw badCode();
      await repo.updateUser(user.id, { passwordHash: await hashPassword(password, pepper) });
      await repo.revokeAllSessions(user.id);
    },
  };
}

export const publicUser = ({ id, name, email, role }) => ({ id, name, email, role });
