import { AppError } from "../utils/http.js";

// Use after requireAuth. Owners may do everything in their shop.
export const requirePermission = (module, action = "view") => async (c, next) => {
  const role = c.get("user")?.role;
  const allowed = role === "owner" || (role === "staff" && c.get("tenant")?.permissions?.[module]?.[action] === true);
  if (!allowed) throw new AppError(403, "FORBIDDEN", "You do not have permission for this.");
  await next();
};
