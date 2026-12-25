# Rent & Sell SaaS (frontend)

Rental and sales management for shops, with Super Admin, Owner and Staff roles.

## Stack
React 18, Vite, React Router, Tailwind CSS v4, Lucide icons.

## Run
```bash
npm install
npm run dev
```

## Sign in
- `/login`: Super Admin or Owner (demo: any email and password)
- `/staff-login`: Staff account created by the owner on the Staff page

## Before production
All data and checks live in the browser (`localStorage`). A backend must handle
authentication, plan limits, permissions and per-shop data isolation.