-- Phase 1 booking: server-side quote/order creation + provider request dispatch

create or replace function public.create_order_with_items(
  p_provider_id uuid,
  p_pickup_address_id uuid,
  p_delivery_address_id uuid,
  p_pickup_schedule timestamptz,
  p_payment_method text,
  p_notes text,
  p_items jsonb -- [{service_id, quantity}]
)
returns public.orders
language plpgsql
security definer
set search_path = public
as $$
declare
  v_actor uuid := auth.uid();
  v_profile public.profiles;
  v_provider public.provider_profiles;
  v_order public.orders;
  v_subtotal numeric(12,2) := 0;
  v_delivery_fee numeric(12,2) := 0;
  v_discount numeric(12,2) := 0;
  v_commission_rate numeric(5,4) := 0.20; -- default 20%; move to platform_settings later
  v_commission numeric(12,2) := 0;
  v_total numeric(12,2) := 0;
  v_item jsonb;
  v_service public.provider_services;
  v_qty numeric(10,2);
  v_line numeric(12,2);
  v_order_number text;
  v_status public.order_status;
  v_payment_status public.payment_status;
begin
  if v_actor is null then raise exception 'Not authenticated'; end if;
  select * into v_profile from public.profiles where id = v_actor and is_suspended = false;
  if not found then raise exception 'Profile not found or suspended'; end if;
  if v_profile.role <> 'customer' then raise exception 'Only customers can place orders'; end if;

  select * into v_provider from public.provider_profiles where id = p_provider_id;
  if not found then raise exception 'Provider not found'; end if;
  if v_provider.status <> 'approved' or v_provider.is_online <> true then
    raise exception 'Provider is not available';
  end if;

  -- Validate addresses belong to customer
  if not exists (select 1 from public.addresses a where a.id = p_pickup_address_id and a.user_id = v_actor) then
    raise exception 'Invalid pickup address';
  end if;
  if not exists (select 1 from public.addresses a where a.id = p_delivery_address_id and a.user_id = v_actor) then
    raise exception 'Invalid delivery address';
  end if;

  if p_payment_method not in ('online','cash_on_delivery') then
    raise exception 'Invalid payment method';
  end if;

  if p_items is null or jsonb_typeof(p_items) <> 'array' or jsonb_array_length(p_items) = 0 then
    raise exception 'Order must include at least one item';
  end if;

  -- Compute subtotal from provider services (server-side; ignore client prices)
  for v_item in select * from jsonb_array_elements(p_items)
  loop
    select * into v_service
    from public.provider_services
    where id = (v_item->>'service_id')::uuid
      and provider_id = p_provider_id
      and is_active = true;
    if not found then raise exception 'Invalid service in order'; end if;

    v_qty := coalesce((v_item->>'quantity')::numeric, 1);
    if v_qty <= 0 then raise exception 'Invalid quantity'; end if;
    v_line := round(v_qty * v_service.price, 2);
    v_subtotal := v_subtotal + v_line;
  end loop;

  v_commission := round(v_subtotal * v_commission_rate, 2);
  v_total := v_subtotal + v_delivery_fee - v_discount;
  if v_total < 0 then v_total := 0; end if;

  v_order_number := public.generate_order_number();
  if p_payment_method = 'online' then
    v_status := 'pending_payment';
    v_payment_status := 'unpaid';
  else
    v_status := 'searching_provider'; -- cash on delivery goes straight to matching
    v_payment_status := 'unpaid';
  end if;

  insert into public.orders (
    order_number, customer_id, provider_id, status,
    pickup_address_id, delivery_address_id, pickup_schedule,
    subtotal, delivery_fee, discount, commission_amount, provider_earning, total,
    payment_method, payment_status, notes
  ) values (
    v_order_number, v_actor, null, v_status,
    p_pickup_address_id, p_delivery_address_id, p_pickup_schedule,
    v_subtotal, v_delivery_fee, v_discount, v_commission, (v_subtotal - v_commission), v_total,
    p_payment_method, v_payment_status, p_notes
  ) returning * into v_order;

  -- Insert items
  for v_item in select * from jsonb_array_elements(p_items)
  loop
    select * into v_service from public.provider_services where id = (v_item->>'service_id')::uuid;
    v_qty := coalesce((v_item->>'quantity')::numeric, 1);
    v_line := round(v_qty * v_service.price, 2);
    insert into public.order_items (order_id, service_id, name, quantity, unit_price, line_total)
    values (v_order.id, v_service.id, v_service.name, v_qty, v_service.price, v_line);
  end loop;

  insert into public.order_status_history (order_id, from_status, to_status, changed_by, actor_role, note)
  values (v_order.id, null, v_status, v_actor, 'customer', 'Order created');

  -- For MVP cash-on-delivery: create provider request immediately.
  -- For online payment, request should be created after verified payment webhook.
  if v_status = 'searching_provider' then
    insert into public.provider_requests (order_id, provider_id, status, expires_at)
    values (v_order.id, p_provider_id, 'pending', now() + interval '60 seconds');

    insert into public.notifications (user_id, type, title, body, data)
    select pp.user_id, 'new_request', 'New laundry request', 'You have a new order request.', jsonb_build_object('order_id', v_order.id)
    from public.provider_profiles pp where pp.id = p_provider_id;
  end if;

  insert into public.notifications (user_id, type, title, body, data)
  values (v_actor, 'order_created', 'Order placed', 'Your order ' || v_order.order_number || ' was created.', jsonb_build_object('order_id', v_order.id));

  return v_order;
end;
$$;
