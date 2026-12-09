-- Orders and checkout.
--
-- A buyer picks tickets on a published event page and gives a name and a Ugandan
-- mobile number. create_order checks stock under row locks and either:
--   * free order (total 0): issues the tickets straight away, or
--   * paid order: holds the tickets for 15 minutes while the buyer pays.
-- Paid tickets count as `sold` only once paid; until then they are a hold. Holds are
-- never written to ticket_types: a pending order whose expires_at has passed simply
-- stops counting, so no clean-up job is needed.
--
-- Payments: no provider is connected yet. In test mode only the event's organizer,
-- signed in, can place and "pay" a paid order (payment_provider = 'test'), so nobody
-- can get real tickets for free. Free orders work for everyone.
--
-- The buyer reaches their order with an unguessable link token, like tickets.

create table public.orders (
  id uuid primary key default gen_random_uuid(),
  event_id uuid not null references public.events (id) on delete cascade,
  organizer_id text not null,
  buyer_name text not null check (char_length(btrim(buyer_name)) between 1 and 100),
  buyer_phone text not null check (buyer_phone ~ '^\+2567[0-9]{8}$'),
  status text not null default 'pending' check (status in ('pending', 'paid', 'cancelled')),
  total_ugx integer not null check (total_ugx >= 0),
  payment_provider text check (payment_provider in ('free', 'test')),
  token text not null unique default encode(extensions.gen_random_bytes(16), 'hex'),
  expires_at timestamptz not null default now() + interval '15 minutes',
  paid_at timestamptz,
  created_at timestamptz not null default now()
);

create index orders_event_idx on public.orders (event_id, created_at);
create index orders_organizer_idx on public.orders (organizer_id);
create index orders_phone_idx on public.orders (event_id, buyer_phone);

create table public.order_items (
  order_id uuid not null references public.orders (id) on delete cascade,
  ticket_type_id uuid not null references public.ticket_types (id) on delete cascade,
  quantity integer not null check (quantity between 1 and 10),
  unit_price_ugx integer not null check (unit_price_ugx >= 0),
  primary key (order_id, ticket_type_id)
);

create index order_items_ticket_type_idx on public.order_items (ticket_type_id);

alter table public.tickets add column order_id uuid references public.orders (id) on delete cascade;
create index tickets_order_idx on public.tickets (order_id);
grant select (order_id) on public.tickets to authenticated;

alter table public.orders enable row level security;
alter table public.order_items enable row level security;

create policy "Organizers read own orders" on public.orders
  for select to authenticated
  using (organizer_id = ((select auth.jwt()) ->> 'sub'));

create policy "Organizers read own order items" on public.order_items
  for select to authenticated
  using (exists (
    select 1 from public.orders o
    where o.id = order_id and o.organizer_id = ((select auth.jwt()) ->> 'sub')
  ));

-- Nobody writes orders directly: only through the functions below.
revoke all on public.orders, public.order_items from anon, authenticated;
grant select (id, event_id, buyer_name, buyer_phone, status, total_ugx, payment_provider, token, expires_at, paid_at, created_at)
  on public.orders to authenticated;
grant select (order_id, ticket_type_id, quantity, unit_price_ugx) on public.order_items to authenticated;

-- Tickets held by unpaid orders that haven't expired, per ticket type.
create or replace function private.held(p_ticket_type_id uuid)
returns integer
language sql
stable
set search_path = ''
as $$
  select coalesce(sum(i.quantity), 0)::integer
  from public.order_items i
  join public.orders o on o.id = i.order_id
  where i.ticket_type_id = p_ticket_type_id
    and o.status = 'pending'
    and o.expires_at > now()
$$;

revoke all on function private.held(uuid) from public, anon, authenticated;

-- Turns a pending order into tickets: one ticket per seat, named after the buyer.
create or replace function private.complete_order(p_order_id uuid, p_provider text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_order public.orders;
  v_item record;
begin
  select * into v_order from public.orders where id = p_order_id for update;
  if v_order.status <> 'pending' then
    raise exception 'Order is not pending' using errcode = '22023';
  end if;

  for v_item in select * from public.order_items where order_id = p_order_id loop
    insert into public.tickets (event_id, ticket_type_id, organizer_id, holder_name, source, order_id)
    select v_order.event_id, v_item.ticket_type_id, v_order.organizer_id, v_order.buyer_name, 'purchase', v_order.id
    from generate_series(1, v_item.quantity);

    update public.ticket_types set sold = sold + v_item.quantity where id = v_item.ticket_type_id;
  end loop;

  update public.orders
     set status = 'paid', paid_at = now(), payment_provider = p_provider
   where id = p_order_id;
end;
$$;

revoke all on function private.complete_order(uuid, text) from public, anon, authenticated;

-- Places an order. p_items: [{"ticket_type_id": "...", "quantity": 2}, ...]
-- Returns {"token", "status"} on success, or {"error": code, ...} the checkout can show:
--   not_on_sale | bad_items | sold_out (ticket_type, left) | payments_unavailable | free_limit (left)
create or replace function public.create_order(p_event_id uuid, p_items jsonb, p_buyer_name text, p_buyer_phone text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_sub text := (select auth.jwt()) ->> 'sub';
  v_event public.events;
  v_line record;
  v_total integer := 0;
  v_count integer := 0;
  v_left integer;
  v_order_id uuid;
  v_token text;
  v_free_taken integer;
begin
  select * into v_event from public.events where id = p_event_id;
  if v_event.id is null or v_event.status <> 'published' or v_event.starts_at <= now() then
    return jsonb_build_object('error', 'not_on_sale');
  end if;

  if jsonb_typeof(p_items) <> 'array' or jsonb_array_length(p_items) = 0 or jsonb_array_length(p_items) > 20 then
    return jsonb_build_object('error', 'bad_items');
  end if;

  -- Lock the requested ticket types (in a fixed order, so concurrent checkouts can't
  -- deadlock) before reading stock, so two buyers can't both take the last seats.
  perform 1 from public.ticket_types t
  where t.event_id = p_event_id
    and t.id in (select x.ticket_type_id from jsonb_to_recordset(p_items) as x(ticket_type_id uuid, quantity integer))
  order by t.id
  for update;

  for v_line in
    select t.id, t.name, t.price_ugx, t.quantity, t.sold, sum(x.quantity)::integer as want
    from jsonb_to_recordset(p_items) as x(ticket_type_id uuid, quantity integer)
    join public.ticket_types t on t.id = x.ticket_type_id and t.event_id = p_event_id
    group by t.id
    order by t.id
  loop
    if v_line.want is null or v_line.want < 1 or v_line.want > 10 then
      return jsonb_build_object('error', 'bad_items');
    end if;
    v_left := v_line.quantity - v_line.sold - private.held(v_line.id);
    if v_line.want > v_left then
      return jsonb_build_object('error', 'sold_out', 'ticket_type', v_line.name, 'left', greatest(v_left, 0));
    end if;
    v_total := v_total + v_line.want * v_line.price_ugx;
    v_count := v_count + v_line.want;
  end loop;

  -- Every requested ticket type must belong to this event.
  if v_count <> (select coalesce(sum((x->>'quantity')::integer), 0) from jsonb_array_elements(p_items) x) then
    return jsonb_build_object('error', 'bad_items');
  end if;

  if v_total > 0 and (v_sub is null or v_sub <> v_event.organizer_id) then
    -- Test mode: no payment provider yet, so only the organizer can try paid checkout.
    return jsonb_build_object('error', 'payments_unavailable');
  end if;

  if v_total = 0 then
    -- Free tickets: at most 10 per phone number per event.
    select coalesce(sum(i.quantity), 0) into v_free_taken
    from public.orders o join public.order_items i on i.order_id = o.id
    where o.event_id = p_event_id and o.buyer_phone = p_buyer_phone and o.status = 'paid' and o.total_ugx = 0;
    if v_free_taken + v_count > 10 then
      return jsonb_build_object('error', 'free_limit', 'left', greatest(10 - v_free_taken, 0));
    end if;
  end if;

  insert into public.orders (event_id, organizer_id, buyer_name, buyer_phone, total_ugx)
  values (p_event_id, v_event.organizer_id, btrim(p_buyer_name), p_buyer_phone, v_total)
  returning id, token into v_order_id, v_token;

  insert into public.order_items (order_id, ticket_type_id, quantity, unit_price_ugx)
  select v_order_id, t.id, sum(x.quantity), t.price_ugx
  from jsonb_to_recordset(p_items) as x(ticket_type_id uuid, quantity integer)
  join public.ticket_types t on t.id = x.ticket_type_id
  group by t.id, t.price_ugx;

  if v_total = 0 then
    perform private.complete_order(v_order_id, 'free');
    return jsonb_build_object('token', v_token, 'status', 'paid');
  end if;

  return jsonb_build_object('token', v_token, 'status', 'pending');
end;
$$;

revoke all on function public.create_order(uuid, jsonb, text, text) from public;
grant execute on function public.create_order(uuid, jsonb, text, text) to anon, authenticated;

-- The buyer's order page. The phone number is masked: the link may be forwarded.
create or replace function public.get_order(p_token text)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select jsonb_build_object(
    'buyer_name', o.buyer_name,
    'buyer_phone', '+256 7•• ••' || right(o.buyer_phone, 4),
    'status', case when o.status = 'pending' and o.expires_at <= now() then 'expired' else o.status end,
    'total_ugx', o.total_ugx,
    'payment_provider', o.payment_provider,
    'expires_at', o.expires_at,
    'paid_at', o.paid_at,
    'created_at', o.created_at,
    'server_now', now(),
    'event_name', e.name,
    'event_slug', e.slug,
    'venue', e.venue,
    'starts_at', e.starts_at,
    'items', (
      select coalesce(jsonb_agg(jsonb_build_object('name', t.name, 'quantity', i.quantity, 'unit_price_ugx', i.unit_price_ugx) order by t.sort_order), '[]'::jsonb)
      from public.order_items i join public.ticket_types t on t.id = i.ticket_type_id
      where i.order_id = o.id
    ),
    'tickets', (
      select coalesce(jsonb_agg(jsonb_build_object('token', k.token, 'holder_name', k.holder_name, 'ticket_type', t.name, 'checked_in_at', k.checked_in_at) order by t.sort_order, k.created_at, k.id), '[]'::jsonb)
      from public.tickets k join public.ticket_types t on t.id = k.ticket_type_id
      where k.order_id = o.id
    )
  )
  from public.orders o
  join public.events e on e.id = o.event_id
  where o.token = p_token
$$;

revoke all on function public.get_order(text) from public;
grant execute on function public.get_order(text) to anon, authenticated;

-- Test-mode payment: only the event's organizer, only for a pending order still on hold.
-- Returns {"status": "paid"} or {"error": "not_allowed" | "expired" | "not_pending"}.
create or replace function public.pay_order_test(p_token text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_sub text := (select auth.jwt()) ->> 'sub';
  v_order public.orders;
begin
  select * into v_order from public.orders where token = p_token for update;
  if v_order.id is null or v_sub is null or v_sub <> v_order.organizer_id then
    return jsonb_build_object('error', 'not_allowed');
  end if;
  if v_order.status <> 'pending' then
    return jsonb_build_object('error', 'not_pending');
  end if;
  if v_order.expires_at <= now() then
    return jsonb_build_object('error', 'expired');
  end if;
  perform private.complete_order(v_order.id, 'test');
  return jsonb_build_object('status', 'paid');
end;
$$;

revoke all on function public.pay_order_test(text) from public, anon;
grant execute on function public.pay_order_test(text) to authenticated;

-- The buyer gives up before paying: release the hold straight away.
create or replace function public.cancel_order(p_token text)
returns jsonb
language sql
security definer
set search_path = ''
as $$
  update public.orders set status = 'cancelled'
  where token = p_token and status = 'pending'
  returning jsonb_build_object('status', 'cancelled')
$$;

revoke all on function public.cancel_order(text) from public;
grant execute on function public.cancel_order(text) to anon, authenticated;
