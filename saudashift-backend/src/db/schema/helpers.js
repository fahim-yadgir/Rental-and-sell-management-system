import { sql } from "drizzle-orm";
import { check, foreignKey, index, integer, sqliteTable, text, unique } from "drizzle-orm/sqlite-core";

export const str = (name) => text(name).notNull();
export const int = (name) => integer(name).notNull();
export const num = (name) => integer(name).notNull().default(0); // money in paise, counts
export const at = (name) => integer(name); // UTC epoch milliseconds, nullable
export const ref = (name) => text(name); // nullable text or id
export const json = (name) => text(name, { mode: "json" });
export const id = () => text("id").primaryKey().$defaultFn(() => crypto.randomUUID());

const stamps = () => ({
  createdAt: integer("created_at").notNull().$defaultFn(() => Date.now()),
  updatedAt: integer("updated_at").notNull().$defaultFn(() => Date.now()).$onUpdateFn(() => Date.now()),
});

export const table = (name, columns, extra) =>
  sqliteTable(name, { id: id(), ...columns, ...stamps() }, extra);

export const notNegative = (name, column) => check(name, sql`${column} >= 0`);

// A table owned by a shop. `refs` maps a column to a parent tenant table: the
// composite key (shop_id, column) makes cross-shop links impossible in the database.
export function tenantTable(name, columns, refs = {}, extra = () => [], shops) {
  return table(name, { shopId: str("shop_id"), ...columns }, (t) => [
    unique(`${name}_shop_id_uq`).on(t.shopId, t.id),
    index(`${name}_shop_idx`).on(t.shopId, t.createdAt),
    foreignKey({ columns: [t.shopId], foreignColumns: [shops.id], name: `${name}_shop_fk` }),
    ...Object.entries(refs).map(([column, parent]) =>
      foreignKey({ columns: [t.shopId, t[column]], foreignColumns: [parent.shopId, parent.id], name: `${name}_${column}_fk` })
    ),
    ...extra(t),
  ]);
}
