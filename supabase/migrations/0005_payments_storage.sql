-- Payments table for Paystack verification/idempotency (Phase 2)
create table if not exists public.payments (
  id uuid primary key default gen_random_uuid(),
  order_id uuid references public.orders(id) on delete set null,
  provider_reference text unique, -- Paystack reference (idempotency key)
  status text not null default 'pending' check (status in ('pending','paid','failed','refunded')),
  amount numeric(12,2) not null default 0,
  currency text not null default 'NGN',
  raw jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.payments enable row level security;
drop policy if exists "payments_select_own" on public.payments;
create policy "payments_select_own" on public.payments
for select using (
  exists (select 1 from public.orders o where o.id = payments.order_id and (o.customer_id = auth.uid() or public.is_admin()))
);
-- No client insert/update policies: server/service-role only.

-- Storage bucket for provider documents (create in Supabase Dashboard or via API)
-- Bucket: provider-documents (private)
-- Suggested policies:
--  - providers can upload/read their own folder: (storage.foldername(name))[1] = auth.uid()::text
--  - admins can read all
-- Use signed URLs for admin review.
