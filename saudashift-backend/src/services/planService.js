import { AppError } from "../utils/http.js";

const DAY = 86_400_000;

export function planService({ plans, shops }) {
  // Without a live subscription a shop is on Basic
  async function entitlements(shopId) {
    const subscription = await plans.current(shopId);
    const plan = subscription ? await plans.byId(subscription.planId) : await plans.byName("Basic");
    if (!plan) throw new AppError(500, "NO_PLANS", "Plans are not set up. Run the migrations.");
    const shop = await shops.byId(shopId);
    return {
      subscription, plan,
      staffLimit: shop.staffLimit ?? plan.staffLimit,
      branchLimit: plan.branchLimit || null, // 0 means no limit
      features: plan.features ?? [],
    };
  }

  async function start(shopId, planId, status, days) {
    if (!(await plans.byId(planId))) throw new AppError(404, "NOT_FOUND", "Plan not found.");
    const startsAt = Date.now();
    await plans.replace(shopId, { planId, status, startsAt, endsAt: startsAt + days * DAY });
    return entitlements(shopId);
  }

  return {
    entitlements,
    async assign(shopId, { planId, status, days }) {
      if ((await plans.byId(planId))?.active === 0) throw new AppError(409, "PLAN_OFF", "This plan is not offered any more.");
      return start(shopId, planId, status, days);
    },
    async startTrial(shopId, planId) {
      if (await plans.everSubscribed(shopId)) throw new AppError(409, "TRIAL_USED", "The free trial has already been used.");
      const plan = await plans.byId(planId);
      if (!plan?.active) throw new AppError(404, "NOT_FOUND", "Plan not found.");
      return start(shopId, planId, "trial", await plans.setting("trialDays", 14));
    },
    async checkRoom(shopId, kind, used) {
      const limit = (await entitlements(shopId))[`${kind}Limit`];
      if (limit !== null && used >= limit) {
        throw new AppError(409, `${kind.toUpperCase()}_LIMIT`, `Your ${kind} limit of ${limit} is reached. Upgrade your plan.`);
      }
    },
  };
}