CREATE TRIGGER purchases_paid_limit BEFORE UPDATE ON purchases WHEN NEW.paid_paise > NEW.total_paise BEGIN SELECT RAISE(ABORT, 'OVERPAID'); END;
--> statement-breakpoint
CREATE TRIGGER purchases_closed BEFORE UPDATE ON purchases WHEN OLD.status = 'cancelled' BEGIN SELECT RAISE(ABORT, 'PURCHASE_CLOSED'); END;
