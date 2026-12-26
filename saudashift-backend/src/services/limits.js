import { AppError } from "../utils/http.js";

export async function enforceLimit(repo, key, max, seconds) {
  const windowStart = Math.floor(Date.now() / (seconds * 1000)) * seconds * 1000;
  if ((await repo.hit(key, windowStart)) > max) {
    throw new AppError(429, "RATE_LIMITED", "Too many attempts. Please try again later.");
  }
}
