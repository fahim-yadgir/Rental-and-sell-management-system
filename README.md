# Rent & Sell SaaS — Frontend Foundation

First frontend batch for an industry-independent rental and sales management SaaS.

## Stack
- React + Vite
- React Router
- Lucide React
- Plain CSS with the Steel & Brass theme

## Run locally
```bash
npm install
npm run dev
```

## Demo access
The login page currently provides demo role selection:
- Super Admin
- Owner
- Staff

Choose a role and enter any non-empty email and password. This is only a frontend preview. It is **not real authentication** and must be replaced with secure backend authentication before production.

## Included in this batch
- Responsive application shell
- Role-aware sidebar navigation
- Topbar with search, notifications and profile menu
- Demo login and logout
- Dashboard with sample metrics and recent activity
- Route guards for the three demo roles
- Starter pages for the main modules

## Next batch
Implement Products & Inventory, including product categories, brands, custom fields, product types (Sell / Rent / Both), stock availability and stock movement history.

## Important architecture note
The product is multi-tenant. Each shop's data must be isolated by a server-verified `shop_id` in the backend. Never trust a client-provided shop ID for authorization.
