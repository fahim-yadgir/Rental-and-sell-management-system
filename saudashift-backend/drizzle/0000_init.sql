CREATE TABLE `idempotency_keys` (
	`id` text PRIMARY KEY NOT NULL,
	`user_id` text NOT NULL,
	`key` text NOT NULL,
	`request_hash` text NOT NULL,
	`response` text,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL,
	FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE UNIQUE INDEX `idempotency_keys_user_id_key_unique` ON `idempotency_keys` (`user_id`,`key`);--> statement-breakpoint
CREATE TABLE `otps` (
	`id` text PRIMARY KEY NOT NULL,
	`email` text NOT NULL,
	`purpose` text NOT NULL,
	`code_hash` text NOT NULL,
	`attempts` integer DEFAULT 0 NOT NULL,
	`expires_at` integer NOT NULL,
	`consumed_at` integer,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL
);
--> statement-breakpoint
CREATE INDEX `otps_lookup_idx` ON `otps` (`email`,`purpose`);--> statement-breakpoint
CREATE TABLE `plans` (
	`id` text PRIMARY KEY NOT NULL,
	`name` text NOT NULL,
	`price_paise` integer DEFAULT 0 NOT NULL,
	`cycle` text DEFAULT 'monthly' NOT NULL,
	`staff_limit` integer DEFAULT 0 NOT NULL,
	`branch_limit` integer DEFAULT 0 NOT NULL,
	`features` text,
	`active` integer DEFAULT 0 NOT NULL,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL,
	CONSTRAINT "plans_price_ck" CHECK("plans"."price_paise" >= 0)
);
--> statement-breakpoint
CREATE UNIQUE INDEX `plans_name_unique` ON `plans` (`name`);--> statement-breakpoint
CREATE TABLE `platform_settings` (
	`id` text PRIMARY KEY NOT NULL,
	`key` text NOT NULL,
	`value` text,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `platform_settings_key_unique` ON `platform_settings` (`key`);--> statement-breakpoint
CREATE TABLE `rate_limits` (
	`id` text PRIMARY KEY NOT NULL,
	`key` text NOT NULL,
	`window_start` integer NOT NULL,
	`count` integer DEFAULT 0 NOT NULL,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `rate_limits_key_window_start_unique` ON `rate_limits` (`key`,`window_start`);--> statement-breakpoint
CREATE TABLE `sessions` (
	`id` text PRIMARY KEY NOT NULL,
	`user_id` text NOT NULL,
	`token_hash` text NOT NULL,
	`csrf_hash` text NOT NULL,
	`expires_at` integer NOT NULL,
	`revoked_at` integer,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL,
	FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE UNIQUE INDEX `sessions_token_hash_unique` ON `sessions` (`token_hash`);--> statement-breakpoint
CREATE TABLE `shops` (
	`id` text PRIMARY KEY NOT NULL,
	`owner_user_id` text NOT NULL,
	`name` text NOT NULL,
	`status` text DEFAULT 'active' NOT NULL,
	`gstin` text DEFAULT '' NOT NULL,
	`address` text DEFAULT '' NOT NULL,
	`phone` text DEFAULT '' NOT NULL,
	`staff_limit` integer,
	`settings` text,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL,
	FOREIGN KEY (`owner_user_id`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE INDEX `shops_owner_idx` ON `shops` (`owner_user_id`);--> statement-breakpoint
CREATE TABLE `users` (
	`id` text PRIMARY KEY NOT NULL,
	`email` text NOT NULL,
	`name` text NOT NULL,
	`phone` text DEFAULT '' NOT NULL,
	`password_hash` text DEFAULT '' NOT NULL,
	`role` text NOT NULL,
	`status` text DEFAULT 'active' NOT NULL,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `users_email_unique` ON `users` (`email`);--> statement-breakpoint
CREATE TABLE `webhook_events` (
	`id` text PRIMARY KEY NOT NULL,
	`provider` text NOT NULL,
	`event_id` text NOT NULL,
	`processed_at` integer,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `webhook_events_provider_event_id_unique` ON `webhook_events` (`provider`,`event_id`);--> statement-breakpoint
CREATE TABLE `activity_logs` (
	`id` text PRIMARY KEY NOT NULL,
	`shop_id` text NOT NULL,
	`user_id` text NOT NULL,
	`action` text NOT NULL,
	`meta` text,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL,
	FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`shop_id`) REFERENCES `shops`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE INDEX `activity_logs_shop_idx` ON `activity_logs` (`shop_id`,`created_at`);--> statement-breakpoint
CREATE UNIQUE INDEX `activity_logs_shop_id_uq` ON `activity_logs` (`shop_id`,`id`);--> statement-breakpoint
CREATE TABLE `branches` (
	`id` text PRIMARY KEY NOT NULL,
	`shop_id` text NOT NULL,
	`name` text NOT NULL,
	`address` text DEFAULT '' NOT NULL,
	`phone` text DEFAULT '' NOT NULL,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL,
	FOREIGN KEY (`shop_id`) REFERENCES `shops`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE INDEX `branches_shop_idx` ON `branches` (`shop_id`,`created_at`);--> statement-breakpoint
CREATE UNIQUE INDEX `branches_shop_id_uq` ON `branches` (`shop_id`,`id`);--> statement-breakpoint
CREATE UNIQUE INDEX `branches_shop_id_name_unique` ON `branches` (`shop_id`,`name`);--> statement-breakpoint
CREATE TABLE `customer_activities` (
	`id` text PRIMARY KEY NOT NULL,
	`shop_id` text NOT NULL,
	`branch_id` text NOT NULL,
	`customer_id` text NOT NULL,
	`type` text NOT NULL,
	`note` text DEFAULT '' NOT NULL,
	`actor_user_id` text NOT NULL,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL,
	FOREIGN KEY (`actor_user_id`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`shop_id`) REFERENCES `shops`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`shop_id`,`branch_id`) REFERENCES `branches`(`shop_id`,`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`shop_id`,`customer_id`) REFERENCES `customers`(`shop_id`,`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE INDEX `customer_activities_shop_idx` ON `customer_activities` (`shop_id`,`created_at`);--> statement-breakpoint
CREATE UNIQUE INDEX `customer_activities_shop_id_uq` ON `customer_activities` (`shop_id`,`id`);--> statement-breakpoint
CREATE TABLE `customers` (
	`id` text PRIMARY KEY NOT NULL,
	`shop_id` text NOT NULL,
	`name` text NOT NULL,
	`phone` text DEFAULT '' NOT NULL,
	`email` text DEFAULT '' NOT NULL,
	`address` text DEFAULT '' NOT NULL,
	`whatsapp_consent` integer DEFAULT 0 NOT NULL,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL,
	FOREIGN KEY (`shop_id`) REFERENCES `shops`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE INDEX `customers_shop_idx` ON `customers` (`shop_id`,`created_at`);--> statement-breakpoint
CREATE INDEX `customers_phone_idx` ON `customers` (`shop_id`,`phone`);--> statement-breakpoint
CREATE UNIQUE INDEX `customers_shop_id_uq` ON `customers` (`shop_id`,`id`);--> statement-breakpoint
CREATE TABLE `expenses` (
	`id` text PRIMARY KEY NOT NULL,
	`shop_id` text NOT NULL,
	`branch_id` text NOT NULL,
	`category` text NOT NULL,
	`amount_paise` integer NOT NULL,
	`date` text NOT NULL,
	`note` text DEFAULT '' NOT NULL,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL,
	FOREIGN KEY (`shop_id`) REFERENCES `shops`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`shop_id`,`branch_id`) REFERENCES `branches`(`shop_id`,`id`) ON UPDATE no action ON DELETE no action,
	CONSTRAINT "expenses_amount_ck" CHECK("expenses"."amount_paise" >= 0)
);
--> statement-breakpoint
CREATE INDEX `expenses_shop_idx` ON `expenses` (`shop_id`,`created_at`);--> statement-breakpoint
CREATE UNIQUE INDEX `expenses_shop_id_uq` ON `expenses` (`shop_id`,`id`);--> statement-breakpoint
CREATE TABLE `files` (
	`id` text PRIMARY KEY NOT NULL,
	`shop_id` text NOT NULL,
	`r2_key` text NOT NULL,
	`type` text NOT NULL,
	`size` integer NOT NULL,
	`uploaded_by` text NOT NULL,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL,
	FOREIGN KEY (`uploaded_by`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`shop_id`) REFERENCES `shops`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE UNIQUE INDEX `files_r2_key_unique` ON `files` (`r2_key`);--> statement-breakpoint
CREATE INDEX `files_shop_idx` ON `files` (`shop_id`,`created_at`);--> statement-breakpoint
CREATE UNIQUE INDEX `files_shop_id_uq` ON `files` (`shop_id`,`id`);--> statement-breakpoint
CREATE TABLE `inventory` (
	`id` text PRIMARY KEY NOT NULL,
	`shop_id` text NOT NULL,
	`branch_id` text NOT NULL,
	`product_id` text NOT NULL,
	`on_hand` integer DEFAULT 0 NOT NULL,
	`min_stock` integer DEFAULT 0 NOT NULL,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL,
	FOREIGN KEY (`shop_id`) REFERENCES `shops`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`shop_id`,`branch_id`) REFERENCES `branches`(`shop_id`,`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`shop_id`,`product_id`) REFERENCES `products`(`shop_id`,`id`) ON UPDATE no action ON DELETE no action,
	CONSTRAINT "inventory_on_hand_ck" CHECK("inventory"."on_hand" >= 0)
);
--> statement-breakpoint
CREATE INDEX `inventory_shop_idx` ON `inventory` (`shop_id`,`created_at`);--> statement-breakpoint
CREATE UNIQUE INDEX `inventory_shop_id_uq` ON `inventory` (`shop_id`,`id`);--> statement-breakpoint
CREATE UNIQUE INDEX `inventory_branch_id_product_id_unique` ON `inventory` (`branch_id`,`product_id`);--> statement-breakpoint
CREATE TABLE `invoices` (
	`id` text PRIMARY KEY NOT NULL,
	`shop_id` text NOT NULL,
	`branch_id` text NOT NULL,
	`ref_type` text NOT NULL,
	`ref_id` text NOT NULL,
	`number` text NOT NULL,
	`file_id` text,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL,
	FOREIGN KEY (`shop_id`) REFERENCES `shops`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`shop_id`,`branch_id`) REFERENCES `branches`(`shop_id`,`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`shop_id`,`file_id`) REFERENCES `files`(`shop_id`,`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE INDEX `invoices_shop_idx` ON `invoices` (`shop_id`,`created_at`);--> statement-breakpoint
CREATE UNIQUE INDEX `invoices_shop_id_uq` ON `invoices` (`shop_id`,`id`);--> statement-breakpoint
CREATE UNIQUE INDEX `invoices_shop_id_number_unique` ON `invoices` (`shop_id`,`number`);--> statement-breakpoint
CREATE TABLE `notifications` (
	`id` text PRIMARY KEY NOT NULL,
	`shop_id` text NOT NULL,
	`branch_id` text NOT NULL,
	`type` text NOT NULL,
	`dedupe_key` text NOT NULL,
	`message` text NOT NULL,
	`read_at` integer,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL,
	FOREIGN KEY (`shop_id`) REFERENCES `shops`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`shop_id`,`branch_id`) REFERENCES `branches`(`shop_id`,`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE INDEX `notifications_shop_idx` ON `notifications` (`shop_id`,`created_at`);--> statement-breakpoint
CREATE UNIQUE INDEX `notifications_shop_id_uq` ON `notifications` (`shop_id`,`id`);--> statement-breakpoint
CREATE UNIQUE INDEX `notifications_shop_id_dedupe_key_unique` ON `notifications` (`shop_id`,`dedupe_key`);--> statement-breakpoint
CREATE TABLE `payments` (
	`id` text PRIMARY KEY NOT NULL,
	`shop_id` text NOT NULL,
	`branch_id` text NOT NULL,
	`direction` text NOT NULL,
	`ref_type` text NOT NULL,
	`ref_id` text NOT NULL,
	`amount_paise` integer NOT NULL,
	`method` text NOT NULL,
	`kind` text NOT NULL,
	`collected_by` text,
	`verified_at` integer,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL,
	FOREIGN KEY (`shop_id`) REFERENCES `shops`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`shop_id`,`branch_id`) REFERENCES `branches`(`shop_id`,`id`) ON UPDATE no action ON DELETE no action,
	CONSTRAINT "payments_amount_ck" CHECK("payments"."amount_paise" >= 0)
);
--> statement-breakpoint
CREATE INDEX `payments_shop_idx` ON `payments` (`shop_id`,`created_at`);--> statement-breakpoint
CREATE INDEX `payments_ref_idx` ON `payments` (`shop_id`,`ref_type`,`ref_id`);--> statement-breakpoint
CREATE UNIQUE INDEX `payments_shop_id_uq` ON `payments` (`shop_id`,`id`);--> statement-breakpoint
CREATE TABLE `products` (
	`id` text PRIMARY KEY NOT NULL,
	`shop_id` text NOT NULL,
	`code` text NOT NULL,
	`name` text NOT NULL,
	`category` text DEFAULT '' NOT NULL,
	`type` text NOT NULL,
	`sale_price_paise` integer DEFAULT 0 NOT NULL,
	`rent_price_paise` integer DEFAULT 0 NOT NULL,
	`deposit_paise` integer DEFAULT 0 NOT NULL,
	`expiry_date` text DEFAULT '' NOT NULL,
	`status` text DEFAULT 'active' NOT NULL,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL,
	FOREIGN KEY (`shop_id`) REFERENCES `shops`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE INDEX `products_shop_idx` ON `products` (`shop_id`,`created_at`);--> statement-breakpoint
CREATE UNIQUE INDEX `products_shop_id_uq` ON `products` (`shop_id`,`id`);--> statement-breakpoint
CREATE UNIQUE INDEX `products_shop_id_code_unique` ON `products` (`shop_id`,`code`);--> statement-breakpoint
CREATE TABLE `purchase_items` (
	`id` text PRIMARY KEY NOT NULL,
	`shop_id` text NOT NULL,
	`purchase_id` text NOT NULL,
	`product_id` text NOT NULL,
	`quantity` integer NOT NULL,
	`price_paise` integer NOT NULL,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL,
	FOREIGN KEY (`shop_id`) REFERENCES `shops`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`shop_id`,`purchase_id`) REFERENCES `purchases`(`shop_id`,`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`shop_id`,`product_id`) REFERENCES `products`(`shop_id`,`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE INDEX `purchase_items_shop_idx` ON `purchase_items` (`shop_id`,`created_at`);--> statement-breakpoint
CREATE UNIQUE INDEX `purchase_items_shop_id_uq` ON `purchase_items` (`shop_id`,`id`);--> statement-breakpoint
CREATE TABLE `purchases` (
	`id` text PRIMARY KEY NOT NULL,
	`shop_id` text NOT NULL,
	`branch_id` text NOT NULL,
	`number` text NOT NULL,
	`subtotal_paise` integer DEFAULT 0 NOT NULL,
	`discount_paise` integer DEFAULT 0 NOT NULL,
	`tax_paise` integer DEFAULT 0 NOT NULL,
	`total_paise` integer DEFAULT 0 NOT NULL,
	`paid_paise` integer DEFAULT 0 NOT NULL,
	`status` text NOT NULL,
	`supplier_id` text NOT NULL,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL,
	FOREIGN KEY (`shop_id`) REFERENCES `shops`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`shop_id`,`branch_id`) REFERENCES `branches`(`shop_id`,`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`shop_id`,`supplier_id`) REFERENCES `suppliers`(`shop_id`,`id`) ON UPDATE no action ON DELETE no action,
	CONSTRAINT "purchases_total_ck" CHECK("purchases"."total_paise" >= 0),
	CONSTRAINT "purchases_paid_ck" CHECK("purchases"."paid_paise" >= 0)
);
--> statement-breakpoint
CREATE INDEX `purchases_shop_idx` ON `purchases` (`shop_id`,`created_at`);--> statement-breakpoint
CREATE UNIQUE INDEX `purchases_shop_id_uq` ON `purchases` (`shop_id`,`id`);--> statement-breakpoint
CREATE UNIQUE INDEX `purchases_shop_id_number_unique` ON `purchases` (`shop_id`,`number`);--> statement-breakpoint
CREATE TABLE `rental_events` (
	`id` text PRIMARY KEY NOT NULL,
	`shop_id` text NOT NULL,
	`branch_id` text NOT NULL,
	`rental_id` text NOT NULL,
	`type` text NOT NULL,
	`data` text,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL,
	FOREIGN KEY (`shop_id`) REFERENCES `shops`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`shop_id`,`branch_id`) REFERENCES `branches`(`shop_id`,`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`shop_id`,`rental_id`) REFERENCES `rentals`(`shop_id`,`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE INDEX `rental_events_shop_idx` ON `rental_events` (`shop_id`,`created_at`);--> statement-breakpoint
CREATE UNIQUE INDEX `rental_events_shop_id_uq` ON `rental_events` (`shop_id`,`id`);--> statement-breakpoint
CREATE TABLE `rental_items` (
	`id` text PRIMARY KEY NOT NULL,
	`shop_id` text NOT NULL,
	`rental_id` text NOT NULL,
	`product_id` text NOT NULL,
	`quantity` integer NOT NULL,
	`price_paise` integer NOT NULL,
	`returned_qty` integer DEFAULT 0 NOT NULL,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL,
	FOREIGN KEY (`shop_id`) REFERENCES `shops`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`shop_id`,`rental_id`) REFERENCES `rentals`(`shop_id`,`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`shop_id`,`product_id`) REFERENCES `products`(`shop_id`,`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE INDEX `rental_items_shop_idx` ON `rental_items` (`shop_id`,`created_at`);--> statement-breakpoint
CREATE UNIQUE INDEX `rental_items_shop_id_uq` ON `rental_items` (`shop_id`,`id`);--> statement-breakpoint
CREATE TABLE `rentals` (
	`id` text PRIMARY KEY NOT NULL,
	`shop_id` text NOT NULL,
	`branch_id` text NOT NULL,
	`number` text NOT NULL,
	`subtotal_paise` integer DEFAULT 0 NOT NULL,
	`discount_paise` integer DEFAULT 0 NOT NULL,
	`tax_paise` integer DEFAULT 0 NOT NULL,
	`total_paise` integer DEFAULT 0 NOT NULL,
	`paid_paise` integer DEFAULT 0 NOT NULL,
	`status` text NOT NULL,
	`customer_id` text NOT NULL,
	`start_date` text NOT NULL,
	`due_date` text NOT NULL,
	`deposit_paise` integer DEFAULT 0 NOT NULL,
	`late_fee_paise` integer DEFAULT 0 NOT NULL,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL,
	FOREIGN KEY (`shop_id`) REFERENCES `shops`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`shop_id`,`branch_id`) REFERENCES `branches`(`shop_id`,`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`shop_id`,`customer_id`) REFERENCES `customers`(`shop_id`,`id`) ON UPDATE no action ON DELETE no action,
	CONSTRAINT "rentals_total_ck" CHECK("rentals"."total_paise" >= 0),
	CONSTRAINT "rentals_paid_ck" CHECK("rentals"."paid_paise" >= 0)
);
--> statement-breakpoint
CREATE INDEX `rentals_shop_idx` ON `rentals` (`shop_id`,`created_at`);--> statement-breakpoint
CREATE UNIQUE INDEX `rentals_shop_id_uq` ON `rentals` (`shop_id`,`id`);--> statement-breakpoint
CREATE UNIQUE INDEX `rentals_shop_id_number_unique` ON `rentals` (`shop_id`,`number`);--> statement-breakpoint
CREATE TABLE `sale_items` (
	`id` text PRIMARY KEY NOT NULL,
	`shop_id` text NOT NULL,
	`sale_id` text NOT NULL,
	`product_id` text NOT NULL,
	`quantity` integer NOT NULL,
	`price_paise` integer NOT NULL,
	`returned_qty` integer DEFAULT 0 NOT NULL,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL,
	FOREIGN KEY (`shop_id`) REFERENCES `shops`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`shop_id`,`sale_id`) REFERENCES `sales`(`shop_id`,`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`shop_id`,`product_id`) REFERENCES `products`(`shop_id`,`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE INDEX `sale_items_shop_idx` ON `sale_items` (`shop_id`,`created_at`);--> statement-breakpoint
CREATE UNIQUE INDEX `sale_items_shop_id_uq` ON `sale_items` (`shop_id`,`id`);--> statement-breakpoint
CREATE TABLE `sale_returns` (
	`id` text PRIMARY KEY NOT NULL,
	`shop_id` text NOT NULL,
	`branch_id` text NOT NULL,
	`sale_id` text NOT NULL,
	`items` text,
	`amount_paise` integer NOT NULL,
	`reason` text DEFAULT '' NOT NULL,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL,
	FOREIGN KEY (`shop_id`) REFERENCES `shops`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`shop_id`,`branch_id`) REFERENCES `branches`(`shop_id`,`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`shop_id`,`sale_id`) REFERENCES `sales`(`shop_id`,`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE INDEX `sale_returns_shop_idx` ON `sale_returns` (`shop_id`,`created_at`);--> statement-breakpoint
CREATE UNIQUE INDEX `sale_returns_shop_id_uq` ON `sale_returns` (`shop_id`,`id`);--> statement-breakpoint
CREATE TABLE `sales` (
	`id` text PRIMARY KEY NOT NULL,
	`shop_id` text NOT NULL,
	`branch_id` text NOT NULL,
	`number` text NOT NULL,
	`subtotal_paise` integer DEFAULT 0 NOT NULL,
	`discount_paise` integer DEFAULT 0 NOT NULL,
	`tax_paise` integer DEFAULT 0 NOT NULL,
	`total_paise` integer DEFAULT 0 NOT NULL,
	`paid_paise` integer DEFAULT 0 NOT NULL,
	`status` text NOT NULL,
	`customer_id` text,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL,
	FOREIGN KEY (`shop_id`) REFERENCES `shops`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`shop_id`,`branch_id`) REFERENCES `branches`(`shop_id`,`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`shop_id`,`customer_id`) REFERENCES `customers`(`shop_id`,`id`) ON UPDATE no action ON DELETE no action,
	CONSTRAINT "sales_total_ck" CHECK("sales"."total_paise" >= 0),
	CONSTRAINT "sales_paid_ck" CHECK("sales"."paid_paise" >= 0)
);
--> statement-breakpoint
CREATE INDEX `sales_shop_idx` ON `sales` (`shop_id`,`created_at`);--> statement-breakpoint
CREATE UNIQUE INDEX `sales_shop_id_uq` ON `sales` (`shop_id`,`id`);--> statement-breakpoint
CREATE UNIQUE INDEX `sales_shop_id_number_unique` ON `sales` (`shop_id`,`number`);--> statement-breakpoint
CREATE TABLE `staff` (
	`id` text PRIMARY KEY NOT NULL,
	`shop_id` text NOT NULL,
	`user_id` text NOT NULL,
	`permissions` text,
	`status` text DEFAULT 'active' NOT NULL,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL,
	FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`shop_id`) REFERENCES `shops`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE INDEX `staff_shop_idx` ON `staff` (`shop_id`,`created_at`);--> statement-breakpoint
CREATE UNIQUE INDEX `staff_shop_id_uq` ON `staff` (`shop_id`,`id`);--> statement-breakpoint
CREATE UNIQUE INDEX `staff_shop_id_user_id_unique` ON `staff` (`shop_id`,`user_id`);--> statement-breakpoint
CREATE TABLE `staff_branches` (
	`id` text PRIMARY KEY NOT NULL,
	`shop_id` text NOT NULL,
	`staff_id` text NOT NULL,
	`branch_id` text NOT NULL,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL,
	FOREIGN KEY (`shop_id`) REFERENCES `shops`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`shop_id`,`staff_id`) REFERENCES `staff`(`shop_id`,`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`shop_id`,`branch_id`) REFERENCES `branches`(`shop_id`,`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE INDEX `staff_branches_shop_idx` ON `staff_branches` (`shop_id`,`created_at`);--> statement-breakpoint
CREATE UNIQUE INDEX `staff_branches_shop_id_uq` ON `staff_branches` (`shop_id`,`id`);--> statement-breakpoint
CREATE UNIQUE INDEX `staff_branches_staff_id_branch_id_unique` ON `staff_branches` (`staff_id`,`branch_id`);--> statement-breakpoint
CREATE TABLE `stock_movements` (
	`id` text PRIMARY KEY NOT NULL,
	`shop_id` text NOT NULL,
	`branch_id` text NOT NULL,
	`product_id` text NOT NULL,
	`quantity` integer NOT NULL,
	`reason` text NOT NULL,
	`ref_id` text DEFAULT '' NOT NULL,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL,
	FOREIGN KEY (`shop_id`) REFERENCES `shops`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`shop_id`,`branch_id`) REFERENCES `branches`(`shop_id`,`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`shop_id`,`product_id`) REFERENCES `products`(`shop_id`,`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE INDEX `stock_movements_shop_idx` ON `stock_movements` (`shop_id`,`created_at`);--> statement-breakpoint
CREATE UNIQUE INDEX `stock_movements_shop_id_uq` ON `stock_movements` (`shop_id`,`id`);--> statement-breakpoint
CREATE TABLE `stock_transfers` (
	`id` text PRIMARY KEY NOT NULL,
	`shop_id` text NOT NULL,
	`from_branch_id` text NOT NULL,
	`to_branch_id` text NOT NULL,
	`product_id` text NOT NULL,
	`quantity` integer NOT NULL,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL,
	FOREIGN KEY (`shop_id`) REFERENCES `shops`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`shop_id`,`from_branch_id`) REFERENCES `branches`(`shop_id`,`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`shop_id`,`to_branch_id`) REFERENCES `branches`(`shop_id`,`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`shop_id`,`product_id`) REFERENCES `products`(`shop_id`,`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE INDEX `stock_transfers_shop_idx` ON `stock_transfers` (`shop_id`,`created_at`);--> statement-breakpoint
CREATE UNIQUE INDEX `stock_transfers_shop_id_uq` ON `stock_transfers` (`shop_id`,`id`);--> statement-breakpoint
CREATE TABLE `subscription_payments` (
	`id` text PRIMARY KEY NOT NULL,
	`shop_id` text NOT NULL,
	`plan_id` text NOT NULL,
	`subscription_id` text,
	`amount_paise` integer NOT NULL,
	`status` text NOT NULL,
	`razorpay_order_id` text NOT NULL,
	`razorpay_payment_id` text,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL,
	FOREIGN KEY (`plan_id`) REFERENCES `plans`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`shop_id`) REFERENCES `shops`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE UNIQUE INDEX `subscription_payments_razorpay_order_id_unique` ON `subscription_payments` (`razorpay_order_id`);--> statement-breakpoint
CREATE UNIQUE INDEX `subscription_payments_razorpay_payment_id_unique` ON `subscription_payments` (`razorpay_payment_id`);--> statement-breakpoint
CREATE INDEX `subscription_payments_shop_idx` ON `subscription_payments` (`shop_id`,`created_at`);--> statement-breakpoint
CREATE UNIQUE INDEX `subscription_payments_shop_id_uq` ON `subscription_payments` (`shop_id`,`id`);--> statement-breakpoint
CREATE TABLE `subscriptions` (
	`id` text PRIMARY KEY NOT NULL,
	`shop_id` text NOT NULL,
	`plan_id` text NOT NULL,
	`status` text NOT NULL,
	`starts_at` integer NOT NULL,
	`ends_at` integer NOT NULL,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL,
	FOREIGN KEY (`plan_id`) REFERENCES `plans`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`shop_id`) REFERENCES `shops`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE INDEX `subscriptions_shop_idx` ON `subscriptions` (`shop_id`,`created_at`);--> statement-breakpoint
CREATE UNIQUE INDEX `subscriptions_shop_id_uq` ON `subscriptions` (`shop_id`,`id`);--> statement-breakpoint
CREATE TABLE `suppliers` (
	`id` text PRIMARY KEY NOT NULL,
	`shop_id` text NOT NULL,
	`name` text NOT NULL,
	`phone` text DEFAULT '' NOT NULL,
	`email` text DEFAULT '' NOT NULL,
	`address` text DEFAULT '' NOT NULL,
	`gstin` text DEFAULT '' NOT NULL,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL,
	FOREIGN KEY (`shop_id`) REFERENCES `shops`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE INDEX `suppliers_shop_idx` ON `suppliers` (`shop_id`,`created_at`);--> statement-breakpoint
CREATE UNIQUE INDEX `suppliers_shop_id_uq` ON `suppliers` (`shop_id`,`id`);--> statement-breakpoint
CREATE TABLE `support_messages` (
	`id` text PRIMARY KEY NOT NULL,
	`shop_id` text NOT NULL,
	`ticket_id` text NOT NULL,
	`user_id` text NOT NULL,
	`body` text NOT NULL,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL,
	FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`shop_id`) REFERENCES `shops`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`shop_id`,`ticket_id`) REFERENCES `support_tickets`(`shop_id`,`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE INDEX `support_messages_shop_idx` ON `support_messages` (`shop_id`,`created_at`);--> statement-breakpoint
CREATE UNIQUE INDEX `support_messages_shop_id_uq` ON `support_messages` (`shop_id`,`id`);--> statement-breakpoint
CREATE TABLE `support_tickets` (
	`id` text PRIMARY KEY NOT NULL,
	`shop_id` text NOT NULL,
	`subject` text NOT NULL,
	`status` text DEFAULT 'open' NOT NULL,
	`priority` text DEFAULT 'normal' NOT NULL,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL,
	FOREIGN KEY (`shop_id`) REFERENCES `shops`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE INDEX `support_tickets_shop_idx` ON `support_tickets` (`shop_id`,`created_at`);--> statement-breakpoint
CREATE UNIQUE INDEX `support_tickets_shop_id_uq` ON `support_tickets` (`shop_id`,`id`);--> statement-breakpoint
CREATE TABLE `whatsapp_configs` (
	`id` text PRIMARY KEY NOT NULL,
	`shop_id` text NOT NULL,
	`mode` text NOT NULL,
	`phone_number_id` text DEFAULT '' NOT NULL,
	`token_encrypted` text DEFAULT '' NOT NULL,
	`automation` text,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL,
	FOREIGN KEY (`shop_id`) REFERENCES `shops`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE INDEX `whatsapp_configs_shop_idx` ON `whatsapp_configs` (`shop_id`,`created_at`);--> statement-breakpoint
CREATE UNIQUE INDEX `whatsapp_configs_shop_id_uq` ON `whatsapp_configs` (`shop_id`,`id`);--> statement-breakpoint
CREATE UNIQUE INDEX `whatsapp_configs_shop_id_unique` ON `whatsapp_configs` (`shop_id`);--> statement-breakpoint
CREATE TABLE `whatsapp_messages` (
	`id` text PRIMARY KEY NOT NULL,
	`shop_id` text NOT NULL,
	`branch_id` text NOT NULL,
	`event` text NOT NULL,
	`to_phone` text NOT NULL,
	`dedupe_key` text NOT NULL,
	`meta_message_id` text DEFAULT '' NOT NULL,
	`status` text NOT NULL,
	`cost_paise` integer DEFAULT 0 NOT NULL,
	`error` text DEFAULT '' NOT NULL,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL,
	FOREIGN KEY (`shop_id`) REFERENCES `shops`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`shop_id`,`branch_id`) REFERENCES `branches`(`shop_id`,`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE INDEX `whatsapp_messages_shop_idx` ON `whatsapp_messages` (`shop_id`,`created_at`);--> statement-breakpoint
CREATE INDEX `wa_meta_idx` ON `whatsapp_messages` (`meta_message_id`);--> statement-breakpoint
CREATE UNIQUE INDEX `whatsapp_messages_shop_id_uq` ON `whatsapp_messages` (`shop_id`,`id`);--> statement-breakpoint
CREATE UNIQUE INDEX `whatsapp_messages_shop_id_dedupe_key_unique` ON `whatsapp_messages` (`shop_id`,`dedupe_key`);--> statement-breakpoint
CREATE TABLE `whatsapp_templates` (
	`id` text PRIMARY KEY NOT NULL,
	`shop_id` text NOT NULL,
	`event` text NOT NULL,
	`name` text NOT NULL,
	`language` text NOT NULL,
	`status` text NOT NULL,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL,
	FOREIGN KEY (`shop_id`) REFERENCES `shops`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE INDEX `whatsapp_templates_shop_idx` ON `whatsapp_templates` (`shop_id`,`created_at`);--> statement-breakpoint
CREATE UNIQUE INDEX `whatsapp_templates_shop_id_uq` ON `whatsapp_templates` (`shop_id`,`id`);--> statement-breakpoint
CREATE UNIQUE INDEX `whatsapp_templates_shop_id_event_language_unique` ON `whatsapp_templates` (`shop_id`,`event`,`language`);--> statement-breakpoint
CREATE TABLE `whatsapp_wallet_transactions` (
	`id` text PRIMARY KEY NOT NULL,
	`shop_id` text NOT NULL,
	`type` text NOT NULL,
	`amount_paise` integer NOT NULL,
	`reference` text NOT NULL,
	`status` text NOT NULL,
	`razorpay_order_id` text,
	`razorpay_payment_id` text,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL,
	FOREIGN KEY (`shop_id`) REFERENCES `shops`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE UNIQUE INDEX `whatsapp_wallet_transactions_reference_unique` ON `whatsapp_wallet_transactions` (`reference`);--> statement-breakpoint
CREATE INDEX `whatsapp_wallet_transactions_shop_idx` ON `whatsapp_wallet_transactions` (`shop_id`,`created_at`);--> statement-breakpoint
CREATE UNIQUE INDEX `wallet_order_uq` ON `whatsapp_wallet_transactions` (`razorpay_order_id`);--> statement-breakpoint
CREATE UNIQUE INDEX `whatsapp_wallet_transactions_shop_id_uq` ON `whatsapp_wallet_transactions` (`shop_id`,`id`);--> statement-breakpoint
CREATE TABLE `whatsapp_wallets` (
	`id` text PRIMARY KEY NOT NULL,
	`shop_id` text NOT NULL,
	`balance_paise` integer DEFAULT 0 NOT NULL,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL,
	FOREIGN KEY (`shop_id`) REFERENCES `shops`(`id`) ON UPDATE no action ON DELETE no action,
	CONSTRAINT "wallet_balance_ck" CHECK("whatsapp_wallets"."balance_paise" >= 0)
);
--> statement-breakpoint
CREATE INDEX `whatsapp_wallets_shop_idx` ON `whatsapp_wallets` (`shop_id`,`created_at`);--> statement-breakpoint
CREATE UNIQUE INDEX `whatsapp_wallets_shop_id_uq` ON `whatsapp_wallets` (`shop_id`,`id`);--> statement-breakpoint
CREATE UNIQUE INDEX `whatsapp_wallets_shop_id_unique` ON `whatsapp_wallets` (`shop_id`);