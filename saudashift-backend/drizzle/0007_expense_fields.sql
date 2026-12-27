PRAGMA foreign_keys=OFF;--> statement-breakpoint
CREATE TABLE `__new_expenses` (
	`id` text PRIMARY KEY NOT NULL,
	`shop_id` text NOT NULL,
	`branch_id` text NOT NULL,
	`category` text NOT NULL,
	`amount_paise` integer NOT NULL,
	`date` text NOT NULL,
	`title` text DEFAULT '' NOT NULL,
	`reference` text DEFAULT '' NOT NULL,
	`note` text DEFAULT '' NOT NULL,
	`product_id` text,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL,
	FOREIGN KEY (`shop_id`) REFERENCES `shops`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`shop_id`,`branch_id`) REFERENCES `branches`(`shop_id`,`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`shop_id`,`product_id`) REFERENCES `products`(`shop_id`,`id`) ON UPDATE no action ON DELETE no action,
	CONSTRAINT "expenses_amount_ck" CHECK("amount_paise" >= 0)
);
--> statement-breakpoint
-- Old rows kept "title\nreference\nnotes" in one note field: split it into the new columns
INSERT INTO `__new_expenses`(`id`, `shop_id`, `branch_id`, `category`, `amount_paise`, `date`, `title`, `reference`, `note`, `product_id`, `created_at`, `updated_at`)
SELECT `id`, `shop_id`, `branch_id`, `category`, `amount_paise`, `date`,
  substr(first, 1, instr(first || char(10), char(10)) - 1),
  substr(rest, 1, instr(rest || char(10), char(10)) - 1),
  substr(rest, instr(rest || char(10), char(10)) + 1),
  NULL, `created_at`, `updated_at`
FROM (SELECT *, `note` AS first, substr(`note`, instr(`note` || char(10), char(10)) + 1) AS rest FROM `expenses`);--> statement-breakpoint
DROP TABLE `expenses`;--> statement-breakpoint
ALTER TABLE `__new_expenses` RENAME TO `expenses`;--> statement-breakpoint
PRAGMA foreign_keys=ON;--> statement-breakpoint
CREATE INDEX `expenses_shop_idx` ON `expenses` (`shop_id`,`created_at`);--> statement-breakpoint
CREATE UNIQUE INDEX `expenses_shop_id_uq` ON `expenses` (`shop_id`,`id`);