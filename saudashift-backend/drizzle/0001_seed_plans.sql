INSERT OR IGNORE INTO plans (id,name,price_paise,cycle,staff_limit,branch_limit,features,active,created_at,updated_at) VALUES ('plan_basic','Basic',49900,'monthly',2,1,'[]',1,0,0);
--> statement-breakpoint
INSERT OR IGNORE INTO plans (id,name,price_paise,cycle,staff_limit,branch_limit,features,active,created_at,updated_at) VALUES ('plan_plus','Plus',99900,'monthly',5,5,'["alerts","whatsapp"]',1,0,0);
--> statement-breakpoint
INSERT OR IGNORE INTO plans (id,name,price_paise,cycle,staff_limit,branch_limit,features,active,created_at,updated_at) VALUES ('plan_pro','Pro',199900,'monthly',10,5,'["alerts","whatsapp"]',1,0,0);
--> statement-breakpoint
INSERT OR IGNORE INTO plans (id,name,price_paise,cycle,staff_limit,branch_limit,features,active,created_at,updated_at) VALUES ('plan_business','Business',0,'monthly',25,0,'["alerts","whatsapp"]',1,0,0);
