-- Phase 1: order number, status transition validation, and transactional provider acceptance
-- Run after 0001_init.sql

-- Order number generator
create or replace function public.generate_order_number()
returns text language plpgsql as $$
declare
  n text;
begin
  n := 'FIC-' || to_char(now(), 'YYYYMMDD') || '-' || upper(substr(replace(gen_random_uuid()::text,'-',''), 1, 6));
  return n;
end;
$$;

-- Validate allowed status transitions
create or replace function public.is_valid_order_transition(from_status public.order_status, to_status public.order_status)
returns boolean language plpgsql immutable as $$
begin
  if from_status is null then
    return to_status in ('pending_payment','searching_provider');
  end if;

  return case
    when from_status = 'pending_payment' and to_status in ('searching_provider','cancelled') then true
    when from_status = 'searching_provider' and to_status in ('provider_assigned','cancelled','refund_pending') then true
    when from_status = 'provider_assigned' and to_status in ('pickup_scheduled','cancelled','disputed') then true
    when from_status = 'pickup_scheduled' and to_status in ('provider_en_route','clothes_collected','cancelled','disputed') then true
    when from_status = 'provider_en_route' and to_status in ('clothes_collected','cancelled','disputed') then true
    when from_status = 'clothes_collected' and to_status in ('received_at_facility','disputed') then true
    when from_status = 'received_at_facility' and to_status in ('washing','disputed') then true
    when from_status = 'washing' and to_status in ('drying','ironing','quality_inspection','disputed') then true
    when from_status = 'drying' and to_status in ('ironing','quality_inspection','disputed') then true
    when from_status = 'ironing' and to_status in ('quality_inspection','ready_for_delivery','disputed') then true
    when from_status = 'quality_inspection' and to_status in ('ready_for_delivery','washing','ironing','disputed') then true
    when from_status = 'ready_for_delivery' and to_status in ('out_for_delivery','delivered','disputed') then true
    when from_status = 'out_for_delivery' and to_status in ('delivered','disputed') then true
    when from_status = 'delivered' and to_status in ('completed','disputed') then true
    when from_status = 'disputed' and to_status in ('refund_pending','completed','cancelled') then true
    when from_status = 'refund_pending' and to_status in ('refunded') then true
    else false
  end;
end;
$$;

-- Server-side status transition with validation + history + notifications (call via RPC).

create or replace function public.transition_order_status(
  p_order_id uuid,
  p_to_status public.order_status,
  p_note text default null
)
returns public.orders
language plpgsql
security definer
set search_path = public
as $$
declare
  v_order public.orders;
  v_before public.order_status;
  v_actor uuid := auth.uid();
  v_actor_role public.user_role;
  v_provider_user_id uuid;
begin
  if v_actor is null then raise exception 'Not authenticated'; end if;
  select role into v_actor_role from public.profiles where id = v_actor and is_suspended = false;
  if v_actor_role is null then raise exception 'Profile not found or suspended'; end if;

  select * into v_order from public.orders where id = p_order_id for update;
  if not found then raise exception 'Order not found'; end if;
  v_before := v_order.status;

  if v_actor_role = 'customer' then
    if v_order.customer_id <> v_actor then raise exception 'Not allowed'; end if;
    if p_to_status not in ('cancelled','disputed') then raise exception 'Customers can only cancel or dispute'; end if;
  elsif v_actor_role = 'provider' then
    select pp.user_id into v_provider_user_id from public.provider_profiles pp where pp.id = v_order.provider_id;
    if v_provider_user_id is distinct from v_actor then raise exception 'Not allowed'; end if;
    if p_to_status in ('refunded','refund_pending') then raise exception 'Provider cannot set refund status'; end if;
  elsif v_actor_role not in ('admin','support') then
    raise exception 'Not allowed';
  end if;

  if not public.is_valid_order_transition(v_before, p_to_status) then
    raise exception 'Invalid status transition: % -> %', v_before, p_to_status;
  end if;

  update public.orders set status = p_to_status, updated_at = now() where id = p_order_id returning * into v_order;

  insert into public.order_status_history (order_id, from_status, to_status, changed_by, actor_role, note)
  values (p_order_id, v_before, p_to_status, v_actor, v_actor_role, p_note);

  -- Notify customer (and provider if assigned)
  insert into public.notifications (user_id, type, title, body, data)
  values (
    v_order.customer_id,
    'order_status',
    'Order status updated',
    'Your order is now: ' || p_to_status::text,
    jsonb_build_object('order_id', v_order.id, 'status', p_to_status)
  );

  if v_order.provider_id is not null then
    insert into public.notifications (user_id, type, title, body, data)
    select pp.user_id, 'order_status', 'Order status updated', 'Order ' || v_order.order_number || ' is now: ' || p_to_status::text,
      jsonb_build_object('order_id', v_order.id, 'status', p_to_status)
    from public.provider_profiles pp where pp.id = v_order.provider_id;
  end if;

  return v_order;
end;
$$;

-- Transactional provider acceptance: first valid accept wins.
create or replace function public.accept_provider_request(p_request_id uuid)
returns public.orders
language plpgsql
security definer
set search_path = public
as $$
declare
  v_actor uuid := auth.uid();
  v_req public.provider_requests;
  v_order public.orders;
  v_provider public.provider_profiles;
begin
  if v_actor is null then raise exception 'Not authenticated'; end if;

  select pp.* into v_provider
  from public.provider_profiles pp
  join public.profiles pr on pr.id = pp.user_id
  where pp.user_id = v_actor and pp.status = 'approved' and pr.is_suspended = false;
  if not found then raise exception 'Approved provider profile not found'; end if;

  select * into v_req from public.provider_requests where id = p_request_id for update;
  if not found then raise exception 'Request not found'; end if;
  if v_req.provider_id <> v_provider.id then raise exception 'Not your request'; end if;
  if v_req.status <> 'pending' then raise exception 'Request is no longer open'; end if;
  if v_req.expires_at < now() then
    update public.provider_requests set status = 'expired', responded_at = now() where id = p_request_id;
    raise exception 'Request expired';
  end if;

  select * into v_order from public.orders where id = v_req.order_id for update;
  if not found then raise exception 'Order not found'; end if;
  if v_order.status <> 'searching_provider' or v_order.provider_id is not null then
    update public.provider_requests set status = 'expired', responded_at = now() where id = p_request_id;
    raise exception 'Order already assigned';
  end if;

  -- Assign
  update public.orders
  set provider_id = v_provider.id,
      status = 'provider_assigned',
      updated_at = now()
  where id = v_order.id
  returning * into v_order;

  update public.provider_requests
  set status = 'accepted', responded_at = now()
  where id = p_request_id;

  -- Close other pending requests for this order
  update public.provider_requests
  set status = 'expired', responded_at = now()
  where order_id = v_order.id and id <> p_request_id and status = 'pending';

  insert into public.order_status_history (order_id, from_status, to_status, changed_by, actor_role, note)
  values (v_order.id, 'searching_provider', 'provider_assigned', v_actor, 'provider', 'Provider accepted request');

  -- Notifications
  insert into public.notifications (user_id, type, title, body, data)
  values (v_order.customer_id, 'provider_assigned', 'Provider assigned', 'A laundry provider has accepted your order.', jsonb_build_object('order_id', v_order.id));

  return v_order;
end;
$$;

-- Allow providers to reject their own pending request
create or replace function public.reject_provider_request(p_request_id uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_actor uuid := auth.uid();
  v_req public.provider_requests;
  v_provider public.provider_profiles;
begin
  select * into v_provider from public.provider_profiles where user_id = v_actor;
  if not found then raise exception 'Provider profile not found'; end if;
  select * into v_req from public.provider_requests where id = p_request_id for update;
  if not found or v_req.provider_id <> v_provider.id then raise exception 'Not allowed'; end if;
  if v_req.status <> 'pending' then return; end if;
  update public.provider_requests set status = 'rejected', responded_at = now() where id = p_request_id;
end;
$$;
