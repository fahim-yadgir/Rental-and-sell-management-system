import { createDb } from "../db/client.js";
import { planRepository } from "../repositories/planRepository.js";
import { shopRepository } from "../repositories/shopRepository.js";
import { planService } from "../services/planService.js";
import { AppError } from "../utils/http.js";

// Use after requireAuth, e.g. requireFeature("whatsapp")
export const requireFeature = (feature) => async (c, next) => {
  const db = createDb(c.env.DB);
  const service = planService({ plans: planRepository(db), shops: shopRepository(db) });
  const { features } = await service.entitlements(c.get("tenant").shopId);
  if (!features.includes(feature)) throw new AppError(403, "PLAN_FEATURE", "Your plan does not include this feature.");
  await next();
};
