-- Admin actions (server-side, audited)

create or replace function public.admin_set_provider_status(p_provider_id uuid, p_status public.provider_status, p_reason text default null)
returns public.provider_profiles
language plpgsql
security definer
set search_path = public
as $$
declare
  v_actor uuid := auth.uid();
  v_provider public.provider_profiles;
begin
  if not public.is_admin() then raise exception 'Admin only'; end if;
  update public.provider_profiles
  set status = p_status, updated_at = now()
  where id = p_provider_id
  returning * into v_provider;
  if not found then raise exception 'Provider not found'; end if;

  insert into public.admin_audit_logs (actor_id, action, target_type, target_id, details)
  values (v_actor, 'provider_status_changed', 'provider_profiles', p_provider_id::text,
    jsonb_build_object('status', p_status, 'reason', p_reason));

  -- notify provider
  insert into public.notifications (user_id, type, title, body, data)
  select user_id, 'provider_status', 'Provider account update',
    'Your provider status is now: ' || p_status::text,
    jsonb_build_object('provider_id', p_provider_id, 'status', p_status)
  from public.provider_profiles where id = p_provider_id;

  return v_provider;
end;
$$;

create or replace function public.admin_set_user_suspended(p_user_id uuid, p_suspended boolean, p_reason text default null)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_actor uuid := auth.uid();
begin
  if not public.is_admin() then raise exception 'Admin only'; end if;
  update public.profiles set is_suspended = p_suspended, updated_at = now() where id = p_user_id;
  insert into public.admin_audit_logs (actor_id, action, target_type, target_id, details)
  values (v_actor, 'user_suspension_changed', 'profiles', p_user_id::text,
    jsonb_build_object('is_suspended', p_suspended, 'reason', p_reason));
end;
$$;

-- Platform settings (simple key/value)
create table if not exists public.platform_settings (
  key text primary key,
  value jsonb not null default '{}'::jsonb,
  updated_by uuid references public.profiles(id),
  updated_at timestamptz not null default now()
);

alter table public.platform_settings enable row level security;
drop policy if exists "platform_settings_read" on public.platform_settings;
create policy "platform_settings_read" on public.platform_settings for select using (true);
drop policy if exists "platform_settings_admin_write" on public.platform_settings;
create policy "platform_settings_admin_write" on public.platform_settings for all using (public.is_admin()) with check (public.is_admin());

insert into public.platform_settings (key, value) values
  ('commission_rate', '{"value": 0.20}'::jsonb),
  ('request_expiry_seconds', '{"value": 60}'::jsonb),
  ('default_city', '{"value": "Ogbomoso"}'::jsonb)
on conflict (key) do nothing;
