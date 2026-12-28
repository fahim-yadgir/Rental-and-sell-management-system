import { inArray, isNotNull, lt, or, and } from "drizzle-orm";
import * as s from "../db/schema/index.js";

// Temporary login and safety records, plus activity logs older than 90 days.
// Business records are never touched.
export function cleanupRepository(db) {
  const remove = async (table, condition, size) => {
    const old = db.select({ id: table.id }).from(table).where(condition).limit(size);
    const result = await db.delete(table).where(inArray(table.id, old));
    return result.meta.changes;
  };
  const DAY = 86_400_000;

  return {
    otps: (now, size) => remove(s.otps, lt(s.otps.expiresAt, now - DAY), size),
    sessions: (now, size) => remove(s.sessions, or(
      lt(s.sessions.expiresAt, now - 7 * DAY),
      and(isNotNull(s.sessions.revokedAt), lt(s.sessions.revokedAt, now - 7 * DAY))
    ), size),
    rateLimits: (now, size) => remove(s.rateLimits, lt(s.rateLimits.windowStart, now - DAY), size),
    idempotencyKeys: (now, size) => remove(s.idempotencyKeys, lt(s.idempotencyKeys.createdAt, now - 7 * DAY), size),
    activityLogs: (now, size) => remove(s.activityLogs, lt(s.activityLogs.createdAt, now - 90 * DAY), size),
  };
}