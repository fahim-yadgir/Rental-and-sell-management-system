CREATE TRIGGER sales_paid_limit BEFORE UPDATE ON sales WHEN NEW.paid_paise > NEW.total_paise BEGIN SELECT RAISE(ABORT, 'OVERPAID'); END;
--> statement-breakpoint
CREATE TRIGGER sale_items_return_limit BEFORE UPDATE ON sale_items WHEN NEW.returned_qty > NEW.quantity BEGIN SELECT RAISE(ABORT, 'OVER_RETURN'); END;
