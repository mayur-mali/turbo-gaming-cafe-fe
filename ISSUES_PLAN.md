# Frontend (`client`) — Issues & Execution Plan

This document tracks what is **already working** and what is **planned next** for the React + Vite + Tailwind frontend.

## Working Now (Completed)

1. **#1 [Phase 1] App Shell, Deep-Navy Sidebar, Theme Toggle & Live Clock** (`src/components/Layout.tsx`, `src/App.tsx`)
2. **#2 [Phase 1] Shop Setup UI** (`src/pages/shop-setup/*`) — Rate Card, Resources, Staff, Snacks, Live Session View, Tax, Shop Details
3. **#3 [Phase 1] Reports UI & Invoice View/Edit/Delete/Print Modals** (`src/pages/reports/*`, `src/components/InvoiceModals.tsx`)
4. **#4 [Phase 2] Live Dashboard, Session Timers, Billing Desk & Public `/live/:id` QR View** (`src/pages/DashboardPage.tsx`, `src/pages/PublicLiveStationPage.tsx`)
5. **#5 [Phase 2] Login Page, AuthContext, RequireAuth & Role-Filtered Sidebar** (`src/pages/LoginPage.tsx`, `src/context/AuthContext.tsx`)
6. **#6 [Ops] Vercel Deployment Prep** (`VITE_API_URL`, `getWsUrl`, 10-min `/api/ping`, Husky + Prettier)

## Pending Roadmap (In Order)

7. **#7 [Phase 2] Change Password Modal in Header / Profile** (`P1-high`)
8. **#8 [Ops] Deploy Frontend to Vercel & Verify SPA Routing (`vercel.json`)** (`P1-high`)
9. **#9 [Phase 3] Customer Details & Credit (Khata) Management Pages** (`P1-high`)
10. **#10 [Phase 3] Membership Plans, Membership Report & Loyalty Program UI** (`P1-high`)
11. **#11 [Phase 3] Advanced Bookings (List & Seat Views) & Tournaments UI** (`P2-medium`)
12. **#12 [Phase 4] Device Control UI (PC Lock, TV Lock, Smart Plug)** (`P2-medium`)

---

## How to Auto-Create All Issues on GitHub

1. Push this `client/` repo to GitHub.
2. Open your repo on GitHub → **Actions** tab → **Create Project Issues**.
3. Click **Run workflow** (choose whether to also create & auto-close completed `done` issues for history).
4. The workflow reads `.github/issues-plan.json`, creates labels, skips any duplicates, and opens all planned issues in order.
