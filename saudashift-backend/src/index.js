import { app } from "./app.js";
import { cleanup } from "./jobs/cleanup.js";
import { reminders } from "./jobs/reminders.js";

export default {
  fetch: app.fetch,
  // Runs on the Cron Trigger in wrangler.jsonc
  scheduled(_event, env, ctx) {
    ctx.waitUntil(Promise.all([cleanup(env), reminders(env)]));
  },
};