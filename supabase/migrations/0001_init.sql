-- Ficent (Laundry Marketplace) - Supabase/Postgres schema (Phase 1 foundation)
-- Run in Supabase SQL Editor or via supabase migrations.
-- NOTE: Review and adapt before production. Use service_role ONLY in trusted server code.

create extension if not exists pgcrypto;

-- Enums
do $$ begin
  create type public.user_role as enum ('customer', 'provider', 'admin', 'support');
exception when duplicate_object then null; end $$;

do $$ begin
  create type public.provider_status as enum ('pending', 'approved', 'rejected', 'suspended');
exception when duplicate_object then null; end $$;

do $$ begin
  create type public.order_status as enum (
    'pending_payment','searching_provider','provider_assigned','pickup_scheduled',
    'provider_en_route','clothes_collected','received_at_facility','washing','drying',
    'ironing','quality_inspection','ready_for_delivery','out_for_delivery','delivered',
    'completed','cancelled','disputed','refund_pending','refunded'
  );
exception when duplicate_object then null; end $$;

do $$ begin
  create type public.payment_status as enum ('unpaid','pending','paid','failed','refunded');
exception when duplicate_object then null; end $$;

-- Profiles (one per auth user). Role is server-controlled.
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  role public.user_role not null default 'customer',
  full_name text,
  phone text,
  email text,
  avatar_url text,
  is_suspended boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Provider profile/business
create table if not exists public.provider_profiles (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null unique references public.profiles(id) on delete cascade,
  business_name text not null,
  description text,
  logo_url text,
  address_line text not null,
  city text not null default 'Ogbomoso',
  latitude double precision,
  longitude double precision,
  service_radius_km numeric not null default 5,
  status public.provider_status not null default 'pending',
  is_online boolean not null default false,
  accepts_pickup boolean not null default true,
  accepts_delivery boolean not null default true,
  rating_avg numeric not null default 0,
  rating_count integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.provider_services (
  id uuid primary key default gen_random_uuid(),
  provider_id uuid not null references public.provider_profiles(id) on delete cascade,
  name text not null,
  category text not null,
  pricing_type text not null check (pricing_type in ('per_item','per_kg','package')),
  price numeric(12,2) not null check (price >= 0),
  turnaround_hours integer not null default 24,
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);

create table if not exists public.addresses (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  label text not null default 'Home',
  line1 text not null,
  line2 text,
  city text not null default 'Ogbomoso',
  state text not null default 'Oyo',
  latitude double precision,
  longitude double precision,
  is_default boolean not null default false,
  created_at timestamptz not null default now()
);

create table if not exists public.orders (
  id uuid primary key default gen_random_uuid(),
  order_number text not null unique,
  customer_id uuid not null references public.profiles(id),
  provider_id uuid references public.provider_profiles(id),
  status public.order_status not null default 'searching_provider',
  pickup_address_id uuid not null references public.addresses(id),
  delivery_address_id uuid not null references public.addresses(id),
  pickup_schedule timestamptz,
  subtotal numeric(12,2) not null default 0,
  delivery_fee numeric(12,2) not null default 0,
  discount numeric(12,2) not null default 0,
  commission_amount numeric(12,2) not null default 0,
  provider_earning numeric(12,2) not null default 0,
  total numeric(12,2) not null default 0,
  payment_method text not null check (payment_method in ('online','cash_on_delivery')),
  payment_status public.payment_status not null default 'unpaid',
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.order_items (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders(id) on delete cascade,
  service_id uuid references public.provider_services(id),
  name text not null,
  quantity numeric(10,2) not null default 1,
  unit_price numeric(12,2) not null default 0,
  line_total numeric(12,2) not null default 0
);

create table if not exists public.order_status_history (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders(id) on delete cascade,
  from_status public.order_status,
  to_status public.order_status not null,
  changed_by uuid references public.profiles(id),
  actor_role public.user_role,
  note text,
  created_at timestamptz not null default now()
);

create table if not exists public.provider_requests (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders(id) on delete cascade,
  provider_id uuid not null references public.provider_profiles(id) on delete cascade,
  status text not null default 'pending' check (status in ('pending','accepted','rejected','expired')),
  expires_at timestamptz not null,
  responded_at timestamptz,
  created_at timestamptz not null default now(),
  unique (order_id, provider_id)
);

create table if not exists public.notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  type text not null,
  title text not null,
  body text not null,
  data jsonb not null default '{}'::jsonb,
  is_read boolean not null default false,
  created_at timestamptz not null default now()
);

create table if not exists public.admin_audit_logs (
  id uuid primary key default gen_random_uuid(),
  actor_id uuid references public.profiles(id),
  action text not null,
  target_type text,
  target_id text,
  details jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

-- Indexes
create index if not exists idx_orders_customer on public.orders(customer_id, created_at desc);
create index if not exists idx_orders_provider on public.orders(provider_id, created_at desc);
create index if not exists idx_orders_status on public.orders(status);
create index if not exists idx_provider_requests_provider on public.provider_requests(provider_id, status);
create index if not exists idx_notifications_user on public.notifications(user_id, is_read, created_at desc);
create index if not exists idx_provider_profiles_status on public.provider_profiles(status, is_online, city);

-- updated_at trigger
create or replace function public.set_updated_at()
returns trigger language plpgsql as $$
begin
  new.updated_at = now();
  return new;
end; $$;

drop trigger if exists set_profiles_updated_at on public.profiles;
create trigger set_profiles_updated_at before update on public.profiles
for each row execute function public.set_updated_at();

drop trigger if exists set_provider_profiles_updated_at on public.provider_profiles;
create trigger set_provider_profiles_updated_at before update on public.provider_profiles
for each row execute function public.set_updated_at();

drop trigger if exists set_orders_updated_at on public.orders;
create trigger set_orders_updated_at before update on public.orders
for each row execute function public.set_updated_at();

-- Create profile on signup (server-side trigger). Only allows customer/provider.
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  requested_role text;
  safe_role public.user_role;
begin
  requested_role := coalesce(new.raw_user_meta_data ->> 'requested_role', 'customer');
  if requested_role = 'provider' then
    safe_role := 'provider';
  else
    safe_role := 'customer'; -- never allow admin/support self-assignment
  end if;

  insert into public.profiles (id, role, full_name, phone, email)
  values (
    new.id,
    safe_role,
    new.raw_user_meta_data ->> 'full_name',
    new.raw_user_meta_data ->> 'phone',
    new.email
  )
  on conflict (id) do nothing;

  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
after insert on auth.users
for each row execute function public.handle_new_user();

-- RLS
alter table public.profiles enable row level security;
alter table public.provider_profiles enable row level security;
alter table public.provider_services enable row level security;
alter table public.addresses enable row level security;
alter table public.orders enable row level security;
alter table public.order_items enable row level security;
alter table public.order_status_history enable row level security;
alter table public.provider_requests enable row level security;
alter table public.notifications enable row level security;
alter table public.admin_audit_logs enable row level security;

-- Helper: check role without trusting client writes
create or replace function public.is_admin()
returns boolean language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.profiles p where p.id = auth.uid() and p.role = 'admin' and p.is_suspended = false
  );
$$;

create or replace function public.is_support()
returns boolean language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.profiles p where p.id = auth.uid() and p.role in ('support','admin') and p.is_suspended = false
  );
$$;

-- PROFILES
drop policy if exists "profiles_select_own_or_admin" on public.profiles;
create policy "profiles_select_own_or_admin" on public.profiles
for select using (id = auth.uid() or public.is_admin());

drop policy if exists "profiles_update_own_basic" on public.profiles;
create policy "profiles_update_own_basic" on public.profiles
for update using (id = auth.uid())
with check (
  id = auth.uid()
  and role = (select p.role from public.profiles p where p.id = auth.uid()) -- cannot self-change role
  and is_suspended = (select p.is_suspended from public.profiles p where p.id = auth.uid())
);

-- PROVIDER PROFILES
drop policy if exists "provider_profiles_public_read_approved" on public.provider_profiles;
create policy "provider_profiles_public_read_approved" on public.provider_profiles
for select using (status = 'approved' or user_id = auth.uid() or public.is_admin());

drop policy if exists "provider_profiles_insert_own" on public.provider_profiles;
create policy "provider_profiles_insert_own" on public.provider_profiles
for insert with check (user_id = auth.uid());

drop policy if exists "provider_profiles_update_own" on public.provider_profiles;
create policy "provider_profiles_update_own" on public.provider_profiles
for update using (user_id = auth.uid() or public.is_admin())
with check (user_id = auth.uid() or public.is_admin());

-- PROVIDER SERVICES
drop policy if exists "provider_services_public_read" on public.provider_services;
create policy "provider_services_public_read" on public.provider_services
for select using (
  exists (select 1 from public.provider_profiles pp where pp.id = provider_id and (pp.status = 'approved' or pp.user_id = auth.uid() or public.is_admin()))
);

drop policy if exists "provider_services_owner_write" on public.provider_services;
create policy "provider_services_owner_write" on public.provider_services
for all using (
  exists (select 1 from public.provider_profiles pp where pp.id = provider_id and pp.user_id = auth.uid())
) with check (
  exists (select 1 from public.provider_profiles pp where pp.id = provider_id and pp.user_id = auth.uid())
);

-- ADDRESSES (private)
drop policy if exists "addresses_owner_all" on public.addresses;
create policy "addresses_owner_all" on public.addresses
for all using (user_id = auth.uid() or public.is_admin())
with check (user_id = auth.uid() or public.is_admin());

-- ORDERS
drop policy if exists "orders_select_own" on public.orders;
create policy "orders_select_own" on public.orders
for select using (
  customer_id = auth.uid()
  or exists (select 1 from public.provider_profiles pp where pp.id = orders.provider_id and pp.user_id = auth.uid())
  or public.is_support()
);

drop policy if exists "orders_insert_customer" on public.orders;
create policy "orders_insert_customer" on public.orders
for insert with check (customer_id = auth.uid());

-- Updates to sensitive order fields should go through server-side functions (Edge Functions/RPC).
-- This policy allows limited provider status progression only as a placeholder; tighten with RPC in production.
drop policy if exists "orders_update_provider_limited" on public.orders;
create policy "orders_update_provider_limited" on public.orders
for update using (
  exists (select 1 from public.provider_profiles pp where pp.id = orders.provider_id and pp.user_id = auth.uid())
  or public.is_admin()
);

-- ORDER ITEMS
drop policy if exists "order_items_select_related" on public.order_items;
create policy "order_items_select_related" on public.order_items
for select using (
  exists (
    select 1 from public.orders o
    where o.id = order_items.order_id and (
      o.customer_id = auth.uid()
      or exists (select 1 from public.provider_profiles pp where pp.id = o.provider_id and pp.user_id = auth.uid())
      or public.is_support()
    )
  )
);

drop policy if exists "order_items_insert_customer" on public.order_items;
create policy "order_items_insert_customer" on public.order_items
for insert with check (
  exists (select 1 from public.orders o where o.id = order_items.order_id and o.customer_id = auth.uid())
);

-- ORDER STATUS HISTORY (read-only to clients; writes via server)
drop policy if exists "order_status_history_select_related" on public.order_status_history;
create policy "order_status_history_select_related" on public.order_status_history
for select using (
  exists (
    select 1 from public.orders o
    where o.id = order_status_history.order_id and (
      o.customer_id = auth.uid()
      or exists (select 1 from public.provider_profiles pp where pp.id = o.provider_id and pp.user_id = auth.uid())
      or public.is_support()
    )
  )
);

-- PROVIDER REQUESTS
drop policy if exists "provider_requests_select_own" on public.provider_requests;
create policy "provider_requests_select_own" on public.provider_requests
for select using (
  exists (select 1 from public.provider_profiles pp where pp.id = provider_requests.provider_id and pp.user_id = auth.uid())
  or public.is_admin()
);

-- NOTIFICATIONS
drop policy if exists "notifications_owner_select" on public.notifications;
create policy "notifications_owner_select" on public.notifications
for select using (user_id = auth.uid());
drop policy if exists "notifications_owner_update" on public.notifications;
create policy "notifications_owner_update" on public.notifications
for update using (user_id = auth.uid()) with check (user_id = auth.uid());

-- ADMIN AUDIT LOGS (admin/support read as needed; no client inserts/updates)
drop policy if exists "audit_admin_read" on public.admin_audit_logs;
create policy "audit_admin_read" on public.admin_audit_logs
for select using (public.is_admin());
