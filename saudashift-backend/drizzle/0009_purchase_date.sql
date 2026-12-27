ALTER TABLE `purchases` ADD `date` text DEFAULT '' NOT NULL;--> statement-breakpoint
-- Cancelled bills are locked by a trigger; the website shows their created date instead
UPDATE purchases SET date = date(created_at / 1000, 'unixepoch', '+330 minutes') WHERE status != 'cancelled';