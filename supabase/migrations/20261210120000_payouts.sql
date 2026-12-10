-- Payouts: organizers withdraw their ticket money to MTN or Airtel mobile money.
--
-- Money rules (see DESIGN.md, Payouts):
-- * Ebba Tickets keeps 5% of each paid ticket's price, rounded to the shilling. It is worked
--   out once, when a Flutterwave payment is applied, and stored on the order (fee_ugx).
-- * Earnings come only from orders paid through Flutterwave (a payments row with outcome
--   'applied'). Live and sandbox (test-key) money are separate balances; the organizer's
--   test button never earns anything.
-- * Earnings become available 24 hours after the event starts.
-- * A payout sends the whole available balance. While one is processing, no other can start.
--   A failed payout returns its amount to the balance.
--
-- start_payout and finish_payout are called by the app server only, with the same shared
-- secret as record_payment (PAYMENTS_DB_SECRET).

alter table public.orders add column fee_ugx integer not null default 0 check (fee_ugx >= 0);

create table public.payout_accounts (
  organizer_id text primary key,
  name text not null check (char_length(btrim(name)) between 2 and 100),
  phone text not null check (phone ~ '^\+2567[0-9]{8}$'),
  network text not null check (network in ('MTN', 'AIRTEL')),
  updated_at timestamptz not null default now()
);

alter table public.payout_accounts enable row level security;

create policy "Organizers read their payout account"
  on public.payout_accounts for select to authenticated
  using (organizer_id = ((select auth.jwt()) ->> 'sub'));

create policy "Organizers add their payout account"
  on public.payout_accounts for insert to authenticated
  with check (organizer_id = ((select auth.jwt()) ->> 'sub'));

create policy "Organizers change their payout account"
  on public.payout_accounts for update to authenticated
  using (organizer_id = ((select auth.jwt()) ->> 'sub'))
  with check (organizer_id = ((select auth.jwt()) ->> 'sub'));

grant select, insert, update on public.payout_accounts to authenticated;

create table public.payouts (
  id uuid primary key default gen_random_uuid(),
  organizer_id text not null,
  amount_ugx integer not null check (amount_ugx > 0),
  live boolean not null,
  status text not null default 'processing' check (status in ('processing', 'paid', 'failed')),
  name text not null,
  phone text not null,
  network text not null,
  transfer_id text,
  message text,
  created_at timestamptz not null default now(),
  completed_at timestamptz
);

create index payouts_organizer_idx on public.payouts (organizer_id, created_at desc);
create unique index payouts_one_processing on public.payouts (organizer_id, live) where status = 'processing';

alter table public.payouts enable row level security;

create policy "Organizers read their payouts"
  on public.payouts for select to authenticated
  using (organizer_id = ((select auth.jwt()) ->> 'sub'));

grant select on public.payouts to authenticated;

-- 5% of each ticket's price, rounded to the shilling.
create or replace function private.order_fee(p_order_id uuid)
returns integer
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(sum(round(i.unit_price_ugx * 0.05)::integer * i.quantity), 0)::integer
  from public.order_items i
  where i.order_id = p_order_id
$$;

revoke all on function private.order_fee(uuid) from public, anon, authenticated;

-- An organizer's money, live or sandbox:
-- {gross, fees, earned, available, on_hold, processing, paid_out}
create or replace function private.balance(p_organizer text, p_live boolean)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  with earned as (
    select o.total_ugx, o.fee_ugx, e.starts_at + interval '24 hours' <= now() as ready
    from public.orders o
    join public.events e on e.id = o.event_id
    where o.organizer_id = p_organizer
      and o.status = 'paid'
      and exists (select 1 from public.payments p where p.order_id = o.id and p.outcome = 'applied' and p.live = p_live)
  ), out as (
    select
      coalesce(sum(amount_ugx) filter (where status = 'processing'), 0) as processing,
      coalesce(sum(amount_ugx) filter (where status = 'paid'), 0) as paid_out
    from public.payouts
    where organizer_id = p_organizer and live = p_live
  )
  select jsonb_build_object(
    'gross', coalesce(sum(total_ugx), 0),
    'fees', coalesce(sum(fee_ugx), 0),
    'earned', coalesce(sum(total_ugx - fee_ugx), 0),
    'on_hold', coalesce(sum(total_ugx - fee_ugx) filter (where not ready), 0),
    'available', greatest(coalesce(sum(total_ugx - fee_ugx) filter (where ready), 0) - (select processing + paid_out from out), 0),
    'processing', (select processing from out),
    'paid_out', (select paid_out from out)
  )
  from earned
$$;

revoke all on function private.balance(text, boolean) from public, anon, authenticated;

-- The signed-in organizer's balance.
create or replace function public.payout_balance(p_live boolean)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select private.balance((select auth.jwt()) ->> 'sub', p_live)
  where (select auth.jwt()) ->> 'sub' is not null
$$;

revoke all on function public.payout_balance(boolean) from public, anon;
grant execute on function public.payout_balance(boolean) to authenticated;

create or replace function private.payments_secret_ok(p_secret text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select p_secret is not null and encode(extensions.digest(p_secret, 'sha256'), 'hex') =
    (select value from private.settings where key = 'payments_db_secret_sha256')
$$;

revoke all on function private.payments_secret_ok(text) from public, anon, authenticated;

-- Reserves the whole available balance as a payout. Server only.
-- Returns {id, amount, name, phone, network} or {error: not_allowed | no_account | busy | too_small, ...}.
create or replace function public.start_payout(p_organizer text, p_live boolean, p_secret text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_account public.payout_accounts;
  v_available integer;
  v_id uuid;
begin
  if not private.payments_secret_ok(p_secret) or p_organizer is null then
    return jsonb_build_object('error', 'not_allowed');
  end if;

  -- One payout at a time per organizer, even with two taps at once.
  perform pg_advisory_xact_lock(hashtext('payout:' || p_organizer));

  select * into v_account from public.payout_accounts where organizer_id = p_organizer;
  if v_account.organizer_id is null then
    return jsonb_build_object('error', 'no_account');
  end if;
  if exists (select 1 from public.payouts where organizer_id = p_organizer and live = p_live and status = 'processing') then
    return jsonb_build_object('error', 'busy');
  end if;

  v_available := (private.balance(p_organizer, p_live) ->> 'available')::integer;
  if v_available < 1000 then
    return jsonb_build_object('error', 'too_small', 'available', v_available);
  end if;

  insert into public.payouts (organizer_id, amount_ugx, live, name, phone, network)
  values (p_organizer, v_available, p_live, v_account.name, v_account.phone, v_account.network)
  returning id into v_id;

  return jsonb_build_object('id', v_id, 'amount', v_available, 'name', v_account.name,
    'phone', v_account.phone, 'network', v_account.network);
end;
$$;

revoke all on function public.start_payout(text, boolean, text) from public;
grant execute on function public.start_payout(text, boolean, text) to anon, authenticated;

-- Records what Flutterwave said about a payout. Server only.
-- p_status: processing (just the transfer id) | paid | failed. A finished payout never changes.
create or replace function public.finish_payout(p_id uuid, p_status text, p_transfer_id text, p_message text, p_secret text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_payout public.payouts;
begin
  if not private.payments_secret_ok(p_secret) then
    return jsonb_build_object('error', 'not_allowed');
  end if;
  if p_status not in ('processing', 'paid', 'failed') then
    return jsonb_build_object('error', 'bad_status');
  end if;

  select * into v_payout from public.payouts where id = p_id for update;
  if v_payout.id is null then
    return jsonb_build_object('error', 'not_found');
  end if;
  if v_payout.status <> 'processing' then
    return jsonb_build_object('status', v_payout.status);
  end if;

  update public.payouts
     set status = p_status,
         transfer_id = coalesce(p_transfer_id, transfer_id),
         message = left(coalesce(p_message, message), 300),
         completed_at = case when p_status = 'processing' then null else now() end
   where id = p_id;
  return jsonb_build_object('status', p_status);
end;
$$;

revoke all on function public.finish_payout(uuid, text, text, text, text) from public;
grant execute on function public.finish_payout(uuid, text, text, text, text) to anon, authenticated;

-- record_payment now stores the 5% fee on the order when a payment is applied.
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
  if not private.payments_secret_ok(p_secret) then
    return jsonb_build_object('error', 'not_allowed');
  end if;

  select * into v_order from public.orders where token = p_token for update;
  if v_order.id is null then
    return jsonb_build_object('error', 'not_found');
  end if;

  select * into v_existing from public.payments where provider_tx_id = p_tx_id;
  if v_existing.provider_tx_id is not null then
    return jsonb_build_object('status', case when v_existing.outcome = 'applied' then 'paid' else 'refund_due' end);
  end if;

  if p_currency is distinct from 'UGX' or p_amount is null or p_amount < v_order.total_ugx then
    return jsonb_build_object('error', 'amount_mismatch');
  end if;

  if v_order.status = 'paid' then
    v_seats_ok := false;
  elsif not (v_order.status = 'pending' and v_order.expires_at > now()) then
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
    update public.orders set status = 'pending', fee_ugx = private.order_fee(v_order.id) where id = v_order.id;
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

-- Payouts the platform sends by hand from the Flutterwave dashboard (Vercel has no fixed IP
-- for Flutterwave's transfer IP whitelist). Server only: the page checks the admin first.
-- Requests still to send first, then the 50 most recent finished ones.
create or replace function public.admin_payouts(p_secret text)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select case when not private.payments_secret_ok(p_secret) then jsonb_build_object('error', 'not_allowed')
  else jsonb_build_object('payouts', coalesce((
    select jsonb_agg(to_jsonb(x) order by x.open desc, x.created_at desc)
    from (
      select p.id, p.organizer_id, p.amount_ugx, p.live, p.status, p.name, p.phone, p.network, p.transfer_id,
             p.message, p.created_at, p.completed_at, p.status = 'processing' as open,
             (select string_agg(e.name, ', ' order by e.starts_at desc) from (
                select name, starts_at from public.events where organizer_id = p.organizer_id order by starts_at desc limit 3
              ) e) as events
      from public.payouts p
      where p.status = 'processing'
         or p.id in (select id from public.payouts where status <> 'processing' order by completed_at desc nulls last limit 50)
    ) x
  ), '[]'::jsonb)) end
$$;

revoke all on function public.admin_payouts(text) from public;
grant execute on function public.admin_payouts(text) to anon, authenticated;
