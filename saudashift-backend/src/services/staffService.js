import * as s from "../db/schema/index.js";
import { AppError } from "../utils/http.js";

const missing = () => new AppError(404, "NOT_FOUND", "Staff member not found.");

export function staffService({ staff, users, plans, repo, user, shopId }) {
  const log = (action, staffId) => repo.insert(s.activityLogs, { userId: user.id, action, meta: { staffId } });

  async function checkBranches(branchIds) {
    for (const id of branchIds ?? []) {
      if (!(await repo.get(s.branches, id))) throw new AppError(400, "BAD_BRANCH", "Choose your own branches.");
    }
  }
  const checkLimit = async () => plans.checkRoom(shopId, "staff", await staff.activeCount());

  return {
    list: () => staff.list(),
    async create(values) {
      await checkBranches(values.branchIds);
      await checkLimit();
      if (await users.userByEmail(values.email)) {
        throw new AppError(409, "ALREADY_EXISTS", "This email is already registered.");
      }
      const id = await staff.create(values);
      await log("staff.create", id);
      return staff.get(id);
    },
    async update(id, values) {
      const member = await staff.get(id);
      if (!member) throw missing();
      await checkBranches(values.branchIds);
      if (values.status === "active" && member.status !== "active") await checkLimit();
      await staff.update(member, values);
      await log("staff.update", id);
      return staff.get(id);
    },
    // Staff are deactivated, not erased, so their past bills keep a name
    deactivate(id) {
      return this.update(id, { status: "inactive" });
    },
  };
}
