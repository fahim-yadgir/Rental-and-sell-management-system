import { and, eq, gt, isNull, lt, sql } from "drizzle-orm";
import * as s from "../db/schema/index.js";

// Login happens before a shop is known, so these look-ups are not shop-scoped.
// Each one is keyed by the user's own id or email.
export function authRepository(db) {
  const one = async (query) => (await query.limit(1))[0] ?? null;

  return {
    userByEmail: (email) => one(db.select().from(s.users).where(eq(s.users.email, email))),

    async createOwner({ name, email, phone, passwordHash, shopName, status = "pending" }) {
      const id = crypto.randomUUID();
      const shopId = crypto.randomUUID();
      await db.batch([
        db.insert(s.users).values({ id, name, email, phone, passwordHash, role: "owner", status }),
        db.insert(s.shops).values({ id: shopId, ownerUserId: id, name: shopName, phone }),
        db.insert(s.branches).values({ shopId, name: "Main branch" }),
      ]);
      return { userId: id, shopId };
    },
    async replacePendingOwner(userId, { name, phone, passwordHash, shopName }) {
      await db.batch([
        db.update(s.users).set({ name, phone, passwordHash }).where(and(eq(s.users.id, userId), eq(s.users.status, "pending"))),
        db.update(s.shops).set({ name: shopName, phone }).where(eq(s.shops.ownerUserId, userId)),
      ]);
    },
    updateUser: (userId, values) => db.update(s.users).set(values).where(eq(s.users.id, userId)),

    async replaceOtp({ email, purpose, codeHash, expiresAt }) {
      await db.batch([
        db.delete(s.otps).where(and(eq(s.otps.email, email), eq(s.otps.purpose, purpose))),
        db.insert(s.otps).values({ email, purpose, codeHash, expiresAt }),
      ]);
    },
    // Counts the attempt and reads the code in one statement, so parallel guesses cannot exceed the limit
    async tryOtp(email, purpose, maxAttempts) {
      const [row] = await db.update(s.otps).set({ attempts: sql`${s.otps.attempts} + 1` })
        .where(and(eq(s.otps.email, email), eq(s.otps.purpose, purpose), isNull(s.otps.consumedAt),
          gt(s.otps.expiresAt, Date.now()), lt(s.otps.attempts, maxAttempts)))
        .returning();
      return row ?? null;
    },
    async consumeOtp(id) {
      const rows = await db.update(s.otps).set({ consumedAt: Date.now() })
        .where(and(eq(s.otps.id, id), isNull(s.otps.consumedAt))).returning();
      return rows.length === 1;
    },

    createSession: (values) => db.insert(s.sessions).values(values),
    sessionByHash: (tokenHash) => one(
      db.select({ session: s.sessions, user: s.users }).from(s.sessions)
        .innerJoin(s.users, eq(s.sessions.userId, s.users.id))
        .where(and(eq(s.sessions.tokenHash, tokenHash), isNull(s.sessions.revokedAt), gt(s.sessions.expiresAt, Date.now())))
    ),
    extendSession: (id, expiresAt) => db.update(s.sessions).set({ expiresAt }).where(eq(s.sessions.id, id)),
    revokeSession: (id) => db.update(s.sessions).set({ revokedAt: Date.now() }).where(eq(s.sessions.id, id)),
    revokeAllSessions: (userId) => db.update(s.sessions).set({ revokedAt: Date.now() }).where(eq(s.sessions.userId, userId)),

    shopOfOwner: (userId) => one(db.select().from(s.shops).where(eq(s.shops.ownerUserId, userId))),
    staffOfUser: (userId) => one(
      db.select({ staff: s.staff, shop: s.shops }).from(s.staff)
        .innerJoin(s.shops, eq(s.staff.shopId, s.shops.id))
        .where(and(eq(s.staff.userId, userId), eq(s.staff.status, "active")))
    ),
    async branchIdsOfStaff(shopId, staffId) {
      const rows = await db.select().from(s.staffBranches)
        .where(and(eq(s.staffBranches.shopId, shopId), eq(s.staffBranches.staffId, staffId)));
      return rows.map((row) => row.branchId);
    },

    async hit(key, windowStart) {
      const [row] = await db.insert(s.rateLimits).values({ key, windowStart, count: 1 })
        .onConflictDoUpdate({ target: [s.rateLimits.key, s.rateLimits.windowStart], set: { count: sql`${s.rateLimits.count} + 1` } })
        .returning();
      return row.count;
    },
  };
}