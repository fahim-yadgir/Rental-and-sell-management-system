import { createDb } from "../db/client.js";
import { cleanupRepository } from "../repositories/cleanupRepository.js";

// Small batches, with a cap that stays under the Free plan's 50 queries per run.
// Anything left over is removed on the next day.
export async function cleanup(env, { now = Date.now(), size = 500, batches = 10 } = {}) {
  const tasks = cleanupRepository(createDb(env.DB));
  const removed = {};
  for (const [name, task] of Object.entries(tasks)) {
    removed[name] = 0;
    for (let i = 0; i < batches; i++) {
      const count = await task(now, size);
      removed[name] += count;
      if (count < size) break;
    }
  }
  console.log("Cleanup removed:", JSON.stringify(removed));
  return removed;
}
