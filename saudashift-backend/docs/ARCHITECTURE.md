# SaudaShift backend: architecture, schema and API plan

## 1. Architecture
React -> Hono Worker (/api/v1) -> D1 (Drizzle), R2, Queues
External: Brevo (OTP), Razorpay (subscriptions and wallet only), Meta Cloud API.

Request flow: route -> middleware (session, CSRF, rate limit, permission, tenant)
-> Zod validator -> service (rules, money) -> repository (tenant-scoped SQL).

Folders under src/: routes, middleware, db/schema, validators, repositories,
services, integrations, queue, jobs, utils. Each is created when first used.

## 2. Rules that apply everywhere
- Tenant: shopId comes from the session, never from the request. A requested
  branchId is checked against the user's access. D1 has no
  row-level security, so all shop data goes through tenantRepository(),
  every shop table has composite (shop_id, id) foreign keys, and tests prove isolation.
  Hierarchy: Platform -> Shops -> Branches -> Staff (no Business level).
- Money: integer paise. Quantities: integers. Times: UTC epoch ms.
  Business dates: YYYY-MM-DD in Asia/Kolkata. Tax rates: basis points.
- Atomic writes: db.batch(). Guards are database constraints, so a bad write
  aborts the whole batch: CHECK(on_hand >= 0), CHECK(balance_paise >= 0),
  unique ledger references, and a trigger that rejects overbooked rentals.
- Idempotency: Idempotency-Key header on all financial POSTs.
- Sessions: random token in an HttpOnly, Secure cookie; only its hash is stored.
  Host frontend and API on the same site (app. and api. subdomains).
- Passwords: PBKDF2-SHA256 via Web Crypto (Workers caps it at 100,000
  iterations), plus a secret pepper and login limits. Staff use OTP only.
  Super Admin always uses password plus OTP.

## 3. Schema
Every table has id, created_at and (if editable) updated_at.
"T" means shop_id and branch_id, both foreign keys and indexed.
The exact columns are defined in src/db/schema/.

Auth
- users(email UNIQUE, name, phone, password_hash?, role super_admin|owner|staff, status)
- sessions(user_id, token_hash UNIQUE, csrf_hash, expires_at, revoked_at)
- otps(email, purpose, code_hash, attempts, expires_at, consumed_at)
- rate_limits(key, window_start, count) UNIQUE(key, window_start)

Tenancy
- shops(owner_user_id, name, status, gstin, address, phone, staff_limit, settings)
- branches(shop_id, name, address, phone) UNIQUE(name)
- staff(shop_id, user_id, permissions JSON, status) UNIQUE(shop_id, user_id)
- staff_branches(staff_id, branch_id) primary key both

Plans
- plans(name UNIQUE, price_paise, cycle, staff_limit, branch_limit, features JSON, active)
- subscriptions(shop_id, plan_id, status trial|active|expired|cancelled, starts_at, ends_at)
- subscription_payments(shop_id, plan_id, subscription_id?, amount_paise, status,
  razorpay_order_id UNIQUE, razorpay_payment_id UNIQUE)

Catalogue and stock
- products(shop_id, code, name, category, type sell|rent|both,
  sale_price_paise, rent_price_paise, deposit_paise, expiry_date, status) UNIQUE(code)
- inventory(T, product_id, on_hand CHECK>=0, min_stock) UNIQUE(branch_id, product_id)
- stock_movements(T, product_id, quantity, reason, ref_type, ref_id)
- stock_transfers(shop_id, from_branch_id, to_branch_id, product_id, quantity)

Parties
- customers(shop_id, name, phone, email, address, whatsapp_consent)
- customer_activities(T, customer_id, type, ref_id, note, actor_user_id)
- suppliers(shop_id, name, phone, email, gstin, address)

Transactions
- sales(T, customer_id, number, subtotal, discount, tax, total, paid, status) UNIQUE(number)
- sale_items(sale_id, product_id, quantity, price, returned_qty)
- sale_returns(T, sale_id, items JSON, amount_paise, reason)
- rentals(T, customer_id, number, start_date, due_date, subtotal, discount, tax,
  late_fee, deposit, total, paid, status)
- rental_items(rental_id, product_id, quantity, rate, returned_qty)
- rental_events(T, rental_id, type extension|partial_return|return|cancel, data JSON)
- purchases(T, supplier_id, number, total, paid, status)
- purchase_items(purchase_id, product_id, quantity, cost)
- expenses(T, category, amount_paise, date, note)
- payments(T, direction in|out, ref_type, ref_id, amount_paise, method
  cash|upi|card|bank|online, kind payment|deposit|refund|supplier, collected_by, verified_at)
- invoices(T, ref_type, ref_id, number, file_id) UNIQUE(number)
- files(shop_id, r2_key UNIQUE, type, size, uploaded_by)

WhatsApp
- whatsapp_configs(shop_id UNIQUE, mode platform|own, phone_number_id, token_encrypted, automation JSON, status)
- whatsapp_templates(shop_id?, event, name, language, status)
- whatsapp_messages(T, event, to_phone, template_id, dedupe_key UNIQUE, meta_message_id, status, cost_paise, error)
- whatsapp_wallets(shop_id UNIQUE, balance_paise CHECK>=0)
- whatsapp_wallet_transactions(shop_id, type recharge|debit|refund|adjustment,
  amount_paise, reference UNIQUE, razorpay_order_id UNIQUE?, razorpay_payment_id, status)

Platform
- webhook_events(provider, event_id, processed_at) UNIQUE(provider, event_id)
- idempotency_keys(user_id, key, request_hash, response JSON) UNIQUE(user_id, key)
- notifications(T, user_id?, type, dedupe_key UNIQUE, message, read_at)
- platform_settings(key UNIQUE, value JSON)
- activity_logs(shop_id?, user_id, action, ref_type, ref_id, meta JSON)
- support_tickets(shop_id, subject, status, priority)
- support_messages(ticket_id, user_id, body)

## 4. API plan (/api/v1)
- auth: register, register/verify, login, login/verify (super admin), otp/request,
  otp/verify (staff), password/forgot, password/reset (owner), logout, me
- shop, branches, staff (CRUD; staff permissions and branches)
- plans, subscription (current, checkout, verify, history)
- products, inventory, transfers
- customers (+activities), suppliers
- sales (+payments, returns), rentals (+extend, returns, payments, cancel)
- purchases (+payments), expenses, payments
- invoices (+pdf), files, reports, dashboard, notifications
- whatsapp: config, templates, messages, wallet, wallet/recharge, wallet/verify
- shop, branches (Phase 4)
- staff: list, create, update, deactivate (Phase 5)
- plans, subscription, subscription/trial (Phase 6); checkout in Phase 14
- products (+movements), inventory: low-stock, adjust, min-stock, transfer (Phase 7)
- customers, suppliers, sales (+payments, returns, tax-settings), payments/:id/verify (Phase 8)
- rentals: settings, create, payments, extend, returns, cancel (Phase 9)
- purchases (+payments, cancel, supplier balance), expenses, payments (Phase 10)
- admin: shops, owners, plans, subscriptions, payments, revenue, wallets,
  pricing, activity, tickets, settings
- webhooks: razorpay, meta (signature verified)

## 5. Phases
1 setup (this), 2 D1 and migrations, 3 auth, 4 tenancy, 5 staff, 6 plans,
7 inventory, 8 sales, 9 rentals, 10 purchases, 11 reports, 12 admin, 13 R2,
14 Razorpay, 15 WhatsApp, 16 queues and cron, 17 hardening and deployment.
