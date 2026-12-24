# Ficent — Laundry Marketplace (Nigeria)

Uber-style laundry marketplace for Ogbomoso, Nigeria. Customers book nearby verified laundry providers; providers handle pickup, washing/ironing, and return delivery. Platform earns a configurable commission.

**Stack:** React + TypeScript + Vite + Tailwind CSS + **Supabase** (Auth, Postgres, Realtime, Storage, Edge Functions) + Leaflet/OpenStreetMap + Vercel.

> This project uses **Supabase** (not Firebase).

## What’s included (Phase 1 scaffold)

- Vite + React + TypeScript + Tailwind app shell
- Supabase client (`src/lib/supabase.ts`) and env example
- Auth context (Supabase Auth) with role-aware routing (customer/provider/admin/support)
- Core pages: landing, auth, find laundry, customer orders, order detail (Realtime), provider dashboard, admin/support dashboard
- Provider onboarding: business profile + services/pricing + online toggle
- Provider request handling: accept/reject via transactional Supabase RPC (`accept_provider_request`)
- Order lifecycle: server-side status transition RPC with validation + history + notifications (`transition_order_status`)
- Booking flow: customer address book + service selection + server-side order creation RPC (`create_order_with_items`) and provider request dispatch
- Supabase migrations: `supabase/migrations/0001_init.sql`, `0002_matching_and_status.sql`, `0003_booking.sql`
- Workflow/prompt docs (Supabase version) in this folder

## Setup

1. **Install dependencies**
   ```bash
   npm install
   ```

2. **Create a Supabase project** (separate dev/prod recommended).
   - In Supabase Dashboard, copy Project URL and anon key.
   - Create `.env` from `.env.example`:
     ```env
     VITE_SUPABASE_URL=https://YOUR_PROJECT_REF.supabase.co
     VITE_SUPABASE_ANON_KEY=your-anon-key
     VITE_PAYSTACK_PUBLIC_KEY=pk_test_xxx
     VITE_DEFAULT_CITY=Ogbomoso
     ```
   - In Supabase Dashboard, enable **Realtime** for `orders` (and optionally `notifications`) tables if you want live status updates.

3. **Apply database migrations (in order)**
   - Run `supabase/migrations/0001_init.sql` in Supabase SQL Editor.
   - Run `supabase/migrations/0002_matching_and_status.sql`.
   - Run `supabase/migrations/0003_booking.sql`.
   - These create core tables/enums/indexes, signup profile trigger, baseline RLS policies, server-side RPCs for transactional provider acceptance and validated order status transitions, and server-side booking/order creation.

4. **Auth settings (Supabase)**
   - Enable Email auth (and Phone/SMS provider when ready).
   - Confirm email settings for your environment.
   - Admin/support roles must be assigned server-side only (never self-signup).

5. **Run locally**
   ```bash
   npm run dev
   ```

## Security notes (Supabase)

- **Anon key is public; security comes from RLS.** Never expose the `service_role` key in frontend/Vite env.
- Keep Paystack secret/webhook secrets in Supabase Edge Function secrets (or backend secret store).
- Money/status fields (payments, commissions, payouts, order status transitions) must be written by trusted server-side functions/RPCs only.
- Provider acceptance must be transactional to prevent double-accept.
- Use private Supabase Storage buckets for identity/business documents; serve via signed URLs.
- See `Laundry marketplace app workflow.md` for the full security controls and test scenarios.

## Next build steps (per workflow)

1. Provider onboarding (profile, docs upload to Supabase Storage, services/prices, areas, availability)
2. Admin provider approval + audit logging
3. Customer booking flow (address book, service selection, server-calculated quote)
4. Matching Edge Function/RPC (ranked dispatch, expiry, transactional accept)
5. Order lifecycle state machine + Realtime timeline
6. Paystack integration (Edge Function webhook verification, idempotency) — Phase 2
7. Reviews/disputes/refunds — Phase 2

## Docs

- `Laundry marketplace app workflow.md` — product workflow + security roles/controls (Supabase)
- `Original project prompt.txt` — original build prompt (Supabase version)
