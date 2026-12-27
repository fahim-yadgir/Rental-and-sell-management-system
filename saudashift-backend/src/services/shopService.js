import * as s from "../db/schema/index.js";
import { AppError } from "../utils/http.js";

const missing = (what) => new AppError(404, "NOT_FOUND", `${what} not found.`);
const view = ({ id, name, address, phone }) => ({ id, name, address, phone });

export function shopService({ shops, repo, user, plans, shopId }) {
  const log = (action, meta) => repo.insert(s.activityLogs, { userId: user.id, action, meta });

  return {
    async shop(shopId) {
      const shop = await shops.byId(shopId);
      if (!shop) throw missing("Shop");
      const { features } = await plans.entitlements(shopId);
      const details = { ...view(shop), gstin: shop.gstin, bill: shop.settings?.bill ?? null, features };
      return user.role === "owner" ? { ...details, status: shop.status } : details;
    },
    async updateShop(shopId, { bill, ...values }) {
      // Other settings (tax, late fees) share this column and must be kept
      const settings = bill && { ...(await shops.byId(shopId)).settings, bill };
      await shops.update(shopId, { ...values, ...(settings && { settings }) });
      await log("shop.update", { fields: [...Object.keys(values), ...(bill ? ["bill"] : [])] });
      return this.shop(shopId);
    },

    listBranches: (page) => repo.list(s.branches, page),
    async createBranch(values) {
      await plans.checkRoom(shopId, "branch", (await repo.list(s.branches, { limit: 100 })).length);
      const branch = await repo.insert(s.branches, values);
      await log("branch.create", { branchId: branch.id });
      return branch;
    },
    async updateBranch(id, values) {
      const branch = await repo.update(s.branches, id, values);
      if (!branch) throw missing("Branch");
      await log("branch.update", { branchId: id });
      return branch;
    },
    async deleteBranch(id) {
      if (!(await repo.get(s.branches, id))) throw missing("Branch");
      if ((await repo.list(s.branches, { limit: 2 })).length < 2) {
        throw new AppError(409, "LAST_BRANCH", "A shop needs at least one branch.");
      }
      // Foreign keys stop deletion if the branch has any records
      await repo.remove(s.branches, id);
      await log("branch.delete", { branchId: id });
    },
  };
}