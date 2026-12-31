-- Only Basic and Plus are sold now
UPDATE subscriptions SET plan_id = 'plan_plus' WHERE plan_id IN ('plan_pro', 'plan_business');
--> statement-breakpoint
UPDATE plans SET active = 0 WHERE id IN ('plan_pro', 'plan_business');