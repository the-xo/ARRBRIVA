# ARRBRIVA Full-Stack E-Commerce Platform — Setup & Deployment Guide

## 1. Architecture Overview
- **Frontend**: React 19, TypeScript, Vite 8, Tailwind CSS v4, React Router v7.
- **Backend**: Express server (`server.ts`) running on port `3000`, serving Vite middleware in development and `dist/` in production.
- **Database**: Embedded SQLite via Node 22 built-in `node:sqlite` (`DatabaseSync`), stored at `data/arrbriva.db` (configurable via `DATABASE_PATH`). WAL mode and foreign keys are enabled automatically.
- **Catalog & Seed Data**: Automatically seeds the 3 core categories (`Fresh Herbs`, `Exotic Vegetables`, `Ready-to-Eat Products`), all 23 ARRBRIVA products with multi-pack variants, 5 serviceable initial PIN zones, sample welcome coupons (`WELCOME10`, `FRESH50`), default homepage content, and store settings. No fake customer accounts, fake testimonials, or fake orders are ever seeded.

---

## 2. Environment Variables
Define these in your `.env` or deployment Secrets manager (see `.env.example`):

| Variable | Required | Purpose |
|---|---|---|
| `PORT` | Optional (`3000`) | HTTP server port |
| `DATABASE_PATH` | Optional (`data/arrbriva.db`) | Path to persistent SQLite file |
| `SESSION_SECRET` | Recommended in production | HMAC secret for signing session tokens (generated per runtime if omitted) |
| `ADMIN_PASSCODE` | Optional | Fixed admin passcode override. If unset, the first administrator claims an account on `/admin` via one-time setup |
| `RAZORPAY_KEY_ID` | For online payments | Razorpay Key ID (`rzp_test_...` or `rzp_live_...`) |
| `RAZORPAY_KEY_SECRET` | For online payments | Razorpay Key Secret used for server-side Order creation and HMAC-SHA256 verification |
| `RAZORPAY_WEBHOOK_SECRET` | Recommended for live | Razorpay Webhook secret for `/api/payments/razorpay/webhook` |

---

## 3. Running Locally & Building
```bash
npm install
npm run dev      # Starts Express + Vite on http://localhost:3000
npm run lint     # TypeScript typecheck
npm run build    # Compiles production frontend bundle into dist/
npm start        # Runs production Express server serving dist/ + /api/*
```

---

## 4. Administrator Access & Initial Claim
1. Navigate to `/admin`.
2. If `ADMIN_PASSCODE` is not set and no admin exists yet, complete the **Claim Administrator Account** form (name, email, strong password). Once claimed, public claiming locks automatically.
3. Alternatively, set `ADMIN_PASSCODE` in environment secrets to require that passcode on `/admin` login.
4. From the Admin Portal you can manage:
   - Announcement bar, Hero slider banners, Why ARRBRIVA cards, and Promotional banners (`Homepage Content`)
   - Products, pack variants, and uploaded photography (`Products` & `Categories`)
   - Atomic stock adjustments with audit ledger (`Inventory`)
   - Serviceable PIN zones, delivery fee rules, and COD thresholds (`Delivery Settings`)
   - Orders, statuses, refunds, coupons, customers, and store policies (`Store Settings`).

---

## 5. Razorpay Payment Integration (Test & Live)
1. Create a Razorpay account and generate Test API Keys (`Key ID` and `Key Secret`).
2. Add `RAZORPAY_KEY_ID` and `RAZORPAY_KEY_SECRET` to your environment secrets.
3. Optional but recommended for production: configure a Razorpay Webhook pointing to `https://<your-domain>/api/payments/razorpay/webhook` subscribed to `payment.captured`, `payment.failed`, and `refund.processed`, and set `RAZORPAY_WEBHOOK_SECRET`.
4. **How verification works**:
   - Cart totals, delivery charges, and coupon discounts are recalculated strictly on the server before creating a Razorpay Order.
   - After checkout modal completion, `/api/orders/:id/verify-razorpay` validates the HMAC-SHA256 signature (`order_id|payment_id`) using `crypto.timingSafeEqual` before marking the order `Paid` and deducting stock atomically.
   - Duplicate webhook deliveries are safely ignored via `webhook_event_id` uniqueness checks.
5. **Switching to Live**: Replace `rzp_test_...` keys with Live keys and switch the Razorpay webhook secret.

---

## 6. Security & Backup Notes
- Passwords use per-user salted `scrypt` hashing (`timingSafeEqual`).
- Sessions use signed `HttpOnly; Secure; SameSite=None; Partitioned` cookies plus in-memory Bearer authorization (never stored in `localStorage`).
- **Database Backup**: Back up `data/arrbriva.db` (and any `-wal`/`-shm` files while quiesced, or via SQLite `.backup`) and `/public/uploads/` before major updates.
