# Rent & Sell SaaS (frontend)

Rental and sales management for shops, with Super Admin, Owner and Staff roles.

## Stack
React 18, Vite, React Router, Tailwind CSS v4, Lucide icons.

## Run locally
Start the backend first, then the frontend.

```bash
cd backend
npm install
npm run db:migrate
npm run dev        # http://localhost:8787
```

```bash
cd frontend
npm install
npm run dev        # http://localhost:5173
```

Copy `backend/dev.vars.example` to `backend/.dev.vars` and set `AUTH_PEPPER`.
Without email settings, OTP codes are printed in the backend terminal.

## Where data is stored
- **Cloudflare D1:** accounts, shops, products, stock, sales, rentals, purchases, expenses, payments, customers, suppliers and plans. The backend checks login, permissions and keeps each shop's data separate.
- **Browser `localStorage`:** signed-in profile, selected branch, WhatsApp and wallet screens, a browser-only activity log and old demo data.
- Invoice PDFs are made in the browser and are not stored.

## Sign in
- `/login`: Super Admin or Owner account
- `/staff-login`: Staff account created by the owner on the Staff page