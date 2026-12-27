import * as s from "../db/schema/index.js";
import { AppError } from "../utils/http.js";

const missing = (what) => new AppError(404, "NOT_FOUND", `${what} not found.`);

export function catalogService({ catalog, repo, user }) {
  const log = (action, meta) => repo.insert(s.activityLogs, { userId: user.id, action, meta });

  async function product(id) {
    const found = await repo.get(s.products, id);
    if (!found) throw missing("Product");
    return found;
  }
  // repo.get hides other shops' and unassigned branches
  async function check(productId, ...branchIds) {
    await product(productId);
    for (const id of branchIds) if (!(await repo.get(s.branches, id))) throw missing("Branch");
  }
  async function guarded(action) {
    try {
      return await action();
    } catch (error) {
      const cause = `${error.message} ${error.cause?.message ?? ""}`;
      if (/RESERVED/.test(cause)) throw new AppError(409, "RESERVED", "This stock is booked for rentals.");
      if (/CHECK constraint/i.test(cause)) throw new AppError(409, "INSUFFICIENT_STOCK", "Not enough stock in this branch.");
      if (/idempotency_keys/i.test(cause) && /UNIQUE/i.test(cause)) {
        throw new AppError(409, "ALREADY_DONE", "This request was already processed.");
      }
      throw error;
    }
  }

  return {
    list: (query) => catalog.products(query),
    get: async (id) => (await catalog.withStock([await product(id)]))[0],
    async create(values) {
      const created = await repo.insert(s.products, values);
      await log("product.create", { productId: created.id });
      return created;
    },
    // Products are never erased, because old bills refer to them
    async update(id, values) {
      const updated = await repo.update(s.products, id, values);
      if (!updated) throw missing("Product");
      await log("product.update", { productId: id, fields: Object.keys(values) });
      return updated;
    },

    lowStock: () => catalog.lowStock(),
    async movements(productId) {
      await product(productId);
      return catalog.movements(productId);
    },
    async adjust(key, values) {
      await check(values.productId, values.branchId);
      await guarded(() => catalog.adjust({ userId: user.id, key }, values));
      await log("stock.adjust", values);
      return this.get(values.productId);
    },
    async transfer(key, values) {
      await check(values.productId, values.fromBranchId, values.toBranchId);
      await guarded(() => catalog.transfer({ userId: user.id, key }, values));
      await log("stock.transfer", values);
      return this.get(values.productId);
    },
    async setMinStock(values) {
      await check(values.productId, values.branchId);
      await catalog.setMinStock(values);
      return this.get(values.productId);
    },
  };
}
