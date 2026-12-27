CREATE VIEW rental_bookings AS SELECT i.shop_id, r.branch_id, i.product_id, r.id AS rental_id, r.start_date,
  max(r.due_date, date('now', '+5 hours', '+30 minutes')) AS end_date, i.quantity - i.returned_qty AS qty
  FROM rental_items i JOIN rentals r ON r.id = i.rental_id WHERE r.status = 'active' AND i.quantity > i.returned_qty;
--> statement-breakpoint
CREATE TRIGGER rental_items_availability AFTER INSERT ON rental_items WHEN
  (SELECT max(used) FROM (SELECT (SELECT coalesce(sum(b.qty), 0) FROM rental_bookings b WHERE b.shop_id = NEW.shop_id AND b.branch_id = (SELECT branch_id FROM rentals WHERE id = NEW.rental_id) AND b.product_id = NEW.product_id AND b.start_date <= p.day AND b.end_date >= p.day) AS used
  FROM (SELECT (SELECT start_date FROM rentals WHERE id = NEW.rental_id) AS day UNION SELECT start_date FROM rental_bookings WHERE shop_id = NEW.shop_id AND branch_id = (SELECT branch_id FROM rentals WHERE id = NEW.rental_id) AND product_id = NEW.product_id AND start_date > (SELECT start_date FROM rentals WHERE id = NEW.rental_id) AND start_date <= (SELECT due_date FROM rentals WHERE id = NEW.rental_id)) p)) > coalesce((SELECT on_hand FROM inventory WHERE shop_id = NEW.shop_id AND branch_id = (SELECT branch_id FROM rentals WHERE id = NEW.rental_id) AND product_id = NEW.product_id), 0)
  BEGIN SELECT RAISE(ABORT, 'NOT_AVAILABLE'); END;
--> statement-breakpoint
CREATE TRIGGER rentals_extension_availability AFTER UPDATE OF due_date ON rentals BEGIN
  SELECT RAISE(ABORT, 'NOT_AVAILABLE') FROM rental_items i WHERE i.rental_id = NEW.id AND
  (SELECT max(used) FROM (SELECT (SELECT coalesce(sum(b.qty), 0) FROM rental_bookings b WHERE b.shop_id = NEW.shop_id AND b.branch_id = NEW.branch_id AND b.product_id = i.product_id AND b.start_date <= p.day AND b.end_date >= p.day) AS used
  FROM (SELECT NEW.start_date AS day UNION SELECT start_date FROM rental_bookings WHERE shop_id = NEW.shop_id AND branch_id = NEW.branch_id AND product_id = i.product_id AND start_date > NEW.start_date AND start_date <= NEW.due_date) p)) > coalesce((SELECT on_hand FROM inventory WHERE shop_id = NEW.shop_id AND branch_id = NEW.branch_id AND product_id = i.product_id), 0); END;
--> statement-breakpoint
CREATE TRIGGER inventory_keeps_bookings AFTER UPDATE OF on_hand ON inventory WHEN NEW.on_hand < OLD.on_hand AND
  (SELECT max(used) FROM (SELECT (SELECT coalesce(sum(b.qty), 0) FROM rental_bookings b WHERE b.shop_id = NEW.shop_id AND b.branch_id = NEW.branch_id AND b.product_id = NEW.product_id AND b.start_date <= p.day AND b.end_date >= p.day) AS used
  FROM (SELECT date('now', '+5 hours', '+30 minutes') AS day UNION SELECT start_date FROM rental_bookings WHERE shop_id = NEW.shop_id AND branch_id = NEW.branch_id AND product_id = NEW.product_id AND start_date > date('now', '+5 hours', '+30 minutes') AND start_date <= '9999-12-31') p)) > NEW.on_hand
  BEGIN SELECT RAISE(ABORT, 'RESERVED'); END;
--> statement-breakpoint
CREATE TRIGGER rentals_paid_limit BEFORE UPDATE ON rentals WHEN NEW.paid_paise > NEW.total_paise BEGIN SELECT RAISE(ABORT, 'OVERPAID'); END;
--> statement-breakpoint
CREATE TRIGGER rentals_closed BEFORE UPDATE ON rentals WHEN OLD.status <> 'active' AND (NEW.status <> OLD.status OR NEW.due_date <> OLD.due_date OR NEW.total_paise <> OLD.total_paise) BEGIN SELECT RAISE(ABORT, 'RENTAL_CLOSED'); END;
--> statement-breakpoint
CREATE TRIGGER rental_items_return_limit BEFORE UPDATE ON rental_items WHEN NEW.returned_qty > NEW.quantity BEGIN SELECT RAISE(ABORT, 'OVER_RETURN'); END;
--> statement-breakpoint
CREATE TRIGGER rental_deposit_limit AFTER INSERT ON payments WHEN NEW.ref_type = 'rental' AND NEW.kind = 'deposit' AND
  (SELECT sum(amount_paise) FROM payments WHERE ref_type = 'rental' AND ref_id = NEW.ref_id AND kind = 'deposit') > (SELECT deposit_paise FROM rentals WHERE id = NEW.ref_id)
  BEGIN SELECT RAISE(ABORT, 'DEPOSIT_TOO_HIGH'); END;
