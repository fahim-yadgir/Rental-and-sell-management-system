import { sql } from "drizzle-orm";

// Owner dashboard figures, added up by the database. Every query is limited to one shop.
export function dashboardRepository(db, { shopId }) {
  return {
    async summary({ from, to, method, today, tz }) {
      // created_at is in milliseconds; tz shifts it to the viewer's local day
      const day = (column) => sql`date(${column} / 1000 + ${tz * 60}, 'unixepoch')`;
      const inRange = (column) => sql`${day(column)} between ${from} and ${to}`;
      const sales = sql`(select number, customer_id, created_at, total_paise as value, total_paise as billed,
        paid_paise as paid, total_paise - paid_paise as due, 'Sale' as type
        from sales where shop_id = ${shopId} and status != 'returned')`;
      const rentals = sql`(select r.number, r.customer_id, r.created_at, r.total_paise as value,
        r.total_paise + r.deposit_paise as billed, r.paid_paise as paid,
        r.total_paise - r.paid_paise + case when r.status = 'active' then r.deposit_paise - coalesce((select sum(p.amount_paise)
          from payments p where p.shop_id = ${shopId} and p.ref_type = 'rental' and p.ref_id = r.id and p.kind = 'deposit'), 0) else 0 end as due,
        'Rental' as type from rentals r where r.shop_id = ${shopId} and r.status != 'cancelled')`;
      const bills = sql`(select * from ${sales} union all select * from ${rentals})`;
      const open = sql`rentals r where r.shop_id = ${shopId} and r.status = 'active'`;

      const [months, [period], [pending], [counts], payments, transactions, returns, out] = await Promise.all([
        db.all(sql`select substr(${day(sql`created_at`)}, 6, 2) as month, type, sum(value) as paise from ${bills}
          where substr(${day(sql`created_at`)}, 1, 4) = ${today.slice(0, 4)} group by 1, 2`),
        db.all(sql`select coalesce(sum(case when type = 'Sale' then value end), 0) as sales,
          coalesce(sum(value), 0) as revenue from ${bills} where ${inRange(sql`created_at`)}`),
        db.all(sql`select coalesce(sum(due), 0) as paise, count(*) as n from ${bills} where due > 0`),
        db.all(sql`select (select count(*) from customers where shop_id = ${shopId}) as customers,
          (select count(*) from ${open} and r.start_date <= ${today} and r.due_date >= ${today}) as active,
          (select count(*) from ${open} and r.due_date < ${today}) as overdue`),
        db.all(sql`select method, direction, sum(amount_paise) as paise from payments
          where shop_id = ${shopId} and ref_type in ('sale', 'rental') and method != 'deposit'
          ${method === "all" ? sql`` : sql`and method = ${method}`} and ${inRange(sql`created_at`)} group by 1, 2`),
        db.all(sql`select b.number as id, c.name as customer, b.type, ${day(sql`b.created_at`)} as date, b.billed as paise, b.paid
          from ${bills} b left join customers c on c.id = b.customer_id and c.shop_id = ${shopId}
          where ${inRange(sql`b.created_at`)} order by b.created_at desc limit 5`),
        db.all(sql`select r.number as id, c.name as customer, r.due_date as date, (select group_concat(p.name, ', ')
          from rental_items i join products p on p.id = i.product_id where i.shop_id = ${shopId} and i.rental_id = r.id) as product
          from rentals r left join customers c on c.id = r.customer_id and c.shop_id = ${shopId}
          where r.shop_id = ${shopId} and r.status = 'active' and r.start_date <= ${today} and r.due_date >= ${today}
          order by r.due_date limit 5`),
        db.all(sql`select i.product_id as productId, sum(i.quantity - i.returned_qty) as units
          from rental_items i join rentals r on r.id = i.rental_id
          where i.shop_id = ${shopId} and r.shop_id = ${shopId} and r.status = 'active' and r.start_date <= ${today} group by 1`),
      ]);
      return { months, period, pending, ...counts, payments, transactions, returns, out };
    },
  };
}