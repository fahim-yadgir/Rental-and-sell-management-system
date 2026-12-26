import { Hono } from "hono";
import { requestId } from "hono/request-id";
import { secureHeaders } from "hono/secure-headers";
import { notFound, onError } from "./middleware/errors.js";
import { corsPolicy, limitBody, originCheck } from "./middleware/security.js";
import { admin } from "./routes/admin.js";
import { auth } from "./routes/auth.js";
import { adminPlanRoutes, planList, subscriptionRoutes } from "./routes/planRoutes.js";
import { branchRoutes, shopRoutes } from "./routes/shop.js";
import { staffRoutes } from "./routes/staffRoutes.js";
import { health } from "./routes/health.js";

export const app = new Hono();

app.use(requestId(), secureHeaders(), corsPolicy, originCheck, limitBody);
app.route("/api/v1/health", health);
app.route("/api/v1/auth", auth);
app.route("/api/v1/shop", shopRoutes);
app.route("/api/v1/branches", branchRoutes);
app.route("/api/v1/staff", staffRoutes);
app.route("/api/v1/admin", admin);
app.route("/api/v1/admin", adminPlanRoutes);
app.route("/api/v1/plans", planList);
app.route("/api/v1/subscription", subscriptionRoutes);
app.notFound(notFound);
app.onError(onError);
