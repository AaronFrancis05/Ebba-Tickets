-- Mobile money payments through Flutterwave.
--
-- The app server verifies every payment with Flutterwave before it calls record_payment.
-- There is no service role key on the server, so record_payment is callable with the anon
-- key but checks a shared secret: its SHA-256 lives in private.settings, the value in the
-- server's PAYMENTS_DB_SECRET environment variable.
--
-- Paid checkout stays organizer-only until private.settings 'payments_open' is 'everyone'.
-- Switch it on only once live keys are in place:
--   update private.settings set value = 'everyone' where key = 'payments_open';

create table private.settings (
  key text primary key,
  value text not null
);

revoke all on private.settings from public, anon, authenticated;

insert into private.settings (key, value) values ('payments_open', 'organizer_only');

alter table public.orders drop constraint orders_payment_provider_check;
alter table public.orders add constraint orders_payment_provider_check
  check (payment_provider in ('free', 'test', 'flutterwave'));

-- One row per payment Flutterwave confirmed. A payment for an order whose hold ran out
-- (or that was cancelled, or paid twice) when no seats are left is kept as refund_due.
create table public.payments (
  provider_tx_id text primary key,
  order_id uuid not null references public.orders (id) on delete cascade,
  amount_ugx integer not null,
  live boolean not null,
  outcome text not null check (outcome in ('applied', 'refund_due')),
  created_at timestamptz not null default now()
);

create index payments_order_id_idx on public.payments (order_id);

alter table public.payments enable row level security;

create policy "Organizers read payments for their orders"
  on public.payments
  for select to authenticated
  using (exists (
    select 1 from public.orders o
    where o.id = order_id and o.organizer_id = ((select auth.jwt()) ->> 'sub')
  ));

grant select on public.payments to authenticated;

-- Paid checkout is open to everyone only when the setting says so.
create or replace function private.payments_open()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce((select value = 'everyone' from private.settings where key = 'payments_open'), false)
$$;

revoke all on function private.payments_open() from public, anon, authenticated;

-- Recorded by the app server after it verified the payment with Flutterwave.
-- Returns {"status": "paid" | "refund_due"} or {"error": "not_allowed" | "not_found" | "amount_mismatch"}.
create or replace function public.record_payment(
  p_token text, p_tx_id text, p_amount integer, p_currency text, p_live boolean, p_secret text
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_order public.orders;
  v_item record;
  v_seats_ok boolean := true;
  v_existing public.payments;
begin
  if p_secret is null or encode(extensions.digest(p_secret, 'sha256'), 'hex') is distinct from
     (select value from private.settings where key = 'payments_db_secret_sha256') then
    return jsonb_build_object('error', 'not_allowed');
  end if;

  select * into v_order from public.orders where token = p_token for update;
  if v_order.id is null then
    return jsonb_build_object('error', 'not_found');
  end if;

  -- The webhook and the buyer's redirect both report the same payment: record it once.
  select * into v_existing from public.payments where provider_tx_id = p_tx_id;
  if v_existing.provider_tx_id is not null then
    return jsonb_build_object('status', case when v_existing.outcome = 'applied' then 'paid' else 'refund_due' end);
  end if;

  if p_currency is distinct from 'UGX' or p_amount is null or p_amount < v_order.total_ugx then
    return jsonb_build_object('error', 'amount_mismatch');
  end if;

  if v_order.status = 'pending' and v_order.expires_at > now() then
    perform private.complete_order(v_order.id, case when p_live then 'flutterwave' else 'test' end);
    insert into public.payments (provider_tx_id, order_id, amount_ugx, live, outcome)
    values (p_tx_id, v_order.id, p_amount, p_live, 'applied');
    return jsonb_build_object('status', 'paid');
  end if;

  -- The hold ran out or the order was cancelled before the payment landed: give the
  -- buyer their tickets if the seats are still free. A second payment for a paid order
  -- is always a refund.
  if v_order.status = 'paid' then
    v_seats_ok := false;
  else
    perform 1 from public.ticket_types t
    where t.id in (select ticket_type_id from public.order_items where order_id = v_order.id)
    order by t.id
    for update;

    for v_item in
      select i.quantity, t.quantity as total, t.sold, t.id
      from public.order_items i join public.ticket_types t on t.id = i.ticket_type_id
      where i.order_id = v_order.id
    loop
      if v_item.quantity > v_item.total - v_item.sold - private.held(v_item.id) then
        v_seats_ok := false;
      end if;
    end loop;
  end if;

  if v_seats_ok then
    update public.orders set status = 'pending' where id = v_order.id;
    perform private.complete_order(v_order.id, case when p_live then 'flutterwave' else 'test' end);
    insert into public.payments (provider_tx_id, order_id, amount_ugx, live, outcome)
    values (p_tx_id, v_order.id, p_amount, p_live, 'applied');
    return jsonb_build_object('status', 'paid');
  end if;

  insert into public.payments (provider_tx_id, order_id, amount_ugx, live, outcome)
  values (p_tx_id, v_order.id, p_amount, p_live, 'refund_due');
  return jsonb_build_object('status', 'refund_due');
end;
$$;

revoke all on function public.record_payment(text, text, integer, text, boolean, text) from public;
grant execute on function public.record_payment(text, text, integer, text, boolean, text) to anon, authenticated;

-- create_order: paid checkout opens to everyone once payments_open is 'everyone'.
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

  if v_count <> (select coalesce(sum((x->>'quantity')::integer), 0) from jsonb_array_elements(p_items) x) then
    return jsonb_build_object('error', 'bad_items');
  end if;

  if v_total > 0 and not private.payments_open() and (v_sub is null or v_sub <> v_event.organizer_id) then
    return jsonb_build_object('error', 'payments_unavailable');
  end if;

  if v_total = 0 then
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

-- get_order: also says whether a payment is waiting on a refund.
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
    'refund_due', exists (select 1 from public.payments p where p.order_id = o.id and p.outcome = 'refund_due'),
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

-- What the server needs to open a Flutterwave checkout for a pending order. The full phone
-- number goes to Flutterwave so the payment page can prefill it. Anyone holding the order
-- link can already pay for it, so this reveals nothing they couldn't type themselves.
create or replace function public.get_order_for_payment(p_token text, p_secret text)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select case
    when p_secret is null or encode(extensions.digest(p_secret, 'sha256'), 'hex') is distinct from
         (select value from private.settings where key = 'payments_db_secret_sha256')
      then jsonb_build_object('error', 'not_allowed')
    else (
      select jsonb_build_object(
        'status', case when o.status = 'pending' and o.expires_at <= now() then 'expired' else o.status end,
        'total_ugx', o.total_ugx,
        'buyer_name', o.buyer_name,
        'buyer_phone', o.buyer_phone,
        'expires_at', o.expires_at,
        'server_now', now(),
        'event_name', e.name,
        'tickets', (select coalesce(sum(i.quantity), 0) from public.order_items i where i.order_id = o.id)
      )
      from public.orders o join public.events e on e.id = o.event_id
      where o.token = p_token
    )
  end
$$;

revoke all on function public.get_order_for_payment(text, text) from public;
grant execute on function public.get_order_for_payment(text, text) to anon, authenticated;

-- Not in this file: the secret's hash, set once per database (never commit the secret):
--   insert into private.settings (key, value) values ('payments_db_secret_sha256', '<sha256 hex of PAYMENTS_DB_SECRET>');

-- Public pages ask this to decide whether to offer paid checkout to everyone.
create or replace function public.paid_checkout_open()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select private.payments_open()
$$;

revoke all on function public.paid_checkout_open() from public;
grant execute on function public.paid_checkout_open() to anon, authenticated;
