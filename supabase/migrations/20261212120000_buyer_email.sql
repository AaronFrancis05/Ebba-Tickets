-- Buyer email: checkout asks for an email next to the phone number. The order
-- confirmation goes to it, and "My tickets" signs buyers in with a 6-digit code
-- sent to it. The server sends the emails; these functions only keep the records.
-- Login codes are stored as hashes the server makes with its secret, never as codes.

alter table public.orders
  add column buyer_email text,
  add column confirmation_sent_at timestamptz,
  add constraint orders_buyer_email_format check (
    buyer_email is null or (
      char_length(buyer_email) <= 254
      and buyer_email = lower(buyer_email)
      and buyer_email ~ '^[^@\s]+@[^@\s]+\.[^@\s]+$'
    )
  );

create index orders_buyer_email_idx on public.orders (buyer_email) where buyer_email is not null;

create table private.email_codes (
  id bigint generated always as identity primary key,
  email text not null,
  code_hash text not null,
  attempts integer not null default 0,
  expires_at timestamptz not null default now() + interval '15 minutes',
  created_at timestamptz not null default now()
);

create index email_codes_email_idx on private.email_codes (email, created_at desc);

-- New create_order: the same rules, plus the buyer's email. The old four-argument
-- version is dropped in the next migration, once the new app is live.

create function public.create_order(p_event_id uuid, p_items jsonb, p_buyer_name text, p_buyer_phone text, p_buyer_email text)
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
  v_email text := lower(btrim(p_buyer_email));
begin
  if v_email is null or char_length(v_email) > 254 or v_email !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' then
    return jsonb_build_object('error', 'bad_email');
  end if;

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

  insert into public.orders (event_id, organizer_id, buyer_name, buyer_phone, buyer_email, total_ugx)
  values (p_event_id, v_event.organizer_id, btrim(p_buyer_name), p_buyer_phone, v_email, v_total)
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

revoke all on function public.create_order(uuid, jsonb, text, text, text) from public;
grant execute on function public.create_order(uuid, jsonb, text, text, text) to anon, authenticated;

-- The order page shows where the confirmation went, partly hidden.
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
    'buyer_email', case when o.buyer_email is null then null
      else left(o.buyer_email, 1) || '•••@' || split_part(o.buyer_email, '@', 2) end,
    'confirmation_sent', o.confirmation_sent_at is not null,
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

-- Records a new login code for an email. At most 5 codes an hour per email.
-- Returns {"ok": true} or {"error": "not_allowed" | "too_many" | "bad_email"}.
create function public.start_email_login(p_email text, p_code_hash text, p_secret text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_email text := lower(btrim(p_email));
begin
  if not private.payments_secret_ok(p_secret) then
    return jsonb_build_object('error', 'not_allowed');
  end if;
  if v_email is null or char_length(v_email) > 254 or v_email !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$'
     or p_code_hash !~ '^[0-9a-f]{64}$' then
    return jsonb_build_object('error', 'bad_email');
  end if;

  delete from private.email_codes where created_at < now() - interval '1 day';

  if (select count(*) from private.email_codes where email = v_email and created_at > now() - interval '1 hour') >= 5 then
    return jsonb_build_object('error', 'too_many');
  end if;

  insert into private.email_codes (email, code_hash) values (v_email, p_code_hash);
  return jsonb_build_object('ok', true);
end;
$$;

-- Checks a login code against the newest unexpired one for the email.
-- 5 wrong tries use the code up. A right code is used once.
-- Returns {"ok": true} or {"error": "not_allowed" | "no_code" | "wrong_code" | "too_many"}.
create function public.verify_email_login(p_email text, p_code_hash text, p_secret text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_email text := lower(btrim(p_email));
  v_code private.email_codes;
begin
  if not private.payments_secret_ok(p_secret) then
    return jsonb_build_object('error', 'not_allowed');
  end if;

  select * into v_code from private.email_codes
  where email = v_email and expires_at > now()
  order by created_at desc
  limit 1
  for update;

  if v_code.id is null then
    return jsonb_build_object('error', 'no_code');
  end if;
  if v_code.attempts >= 5 then
    return jsonb_build_object('error', 'too_many');
  end if;
  if v_code.code_hash is distinct from p_code_hash then
    update private.email_codes set attempts = attempts + 1 where id = v_code.id;
    return jsonb_build_object('error', case when v_code.attempts + 1 >= 5 then 'too_many' else 'wrong_code' end);
  end if;

  delete from private.email_codes where email = v_email;
  return jsonb_build_object('ok', true);
end;
$$;

-- The paid orders bought with an email, for "My tickets". Upcoming events first.
create function public.orders_for_email(p_email text, p_secret text)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select case
    when not private.payments_secret_ok(p_secret) then jsonb_build_object('error', 'not_allowed')
    else jsonb_build_object('orders', coalesce((
      select jsonb_agg(x.o order by x.upcoming desc, case when x.upcoming then x.starts_at end asc, x.starts_at desc)
      from (
        select e.starts_at, e.starts_at > now() - interval '12 hours' as upcoming,
          jsonb_build_object(
            'token', o.token,
            'event_name', e.name,
            'venue', e.venue,
            'starts_at', e.starts_at,
            'total_ugx', o.total_ugx,
            'paid_at', o.paid_at,
            'tickets', (select count(*) from public.tickets k where k.order_id = o.id),
            'ticket_tokens', (select coalesce(jsonb_agg(k.token order by k.created_at, k.id), '[]'::jsonb) from public.tickets k where k.order_id = o.id)
          ) as o
        from public.orders o
        join public.events e on e.id = o.event_id
        where o.buyer_email = lower(btrim(p_email)) and o.status = 'paid'
      ) x
    ), '[]'::jsonb))
  end
$$;

-- Marks a paid order's confirmation as sent, once, and returns what the email needs.
-- Returns the details, {"skip": true} (no email, not paid, or already sent) or {"error": "not_allowed"}.
create function public.claim_order_email(p_token text, p_secret text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_order public.orders;
  v_event public.events;
begin
  if not private.payments_secret_ok(p_secret) then
    return jsonb_build_object('error', 'not_allowed');
  end if;

  update public.orders set confirmation_sent_at = now()
  where token = p_token and status = 'paid' and buyer_email is not null and confirmation_sent_at is null
  returning * into v_order;

  if v_order.id is null then
    return jsonb_build_object('skip', true);
  end if;

  select * into v_event from public.events where id = v_order.event_id;

  return jsonb_build_object(
    'email', v_order.buyer_email,
    'buyer_name', v_order.buyer_name,
    'total_ugx', v_order.total_ugx,
    'event_name', v_event.name,
    'venue', v_event.venue,
    'starts_at', v_event.starts_at,
    'items', (
      select coalesce(jsonb_agg(jsonb_build_object('name', t.name, 'quantity', i.quantity) order by t.sort_order), '[]'::jsonb)
      from public.order_items i join public.ticket_types t on t.id = i.ticket_type_id
      where i.order_id = v_order.id
    )
  );
end;
$$;

-- Lets the server try again when sending failed.
create function public.release_order_email(p_token text, p_secret text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not private.payments_secret_ok(p_secret) then
    return jsonb_build_object('error', 'not_allowed');
  end if;
  update public.orders set confirmation_sent_at = null where token = p_token;
  return jsonb_build_object('ok', true);
end;
$$;

revoke all on function public.start_email_login(text, text, text) from public;
revoke all on function public.verify_email_login(text, text, text) from public;
revoke all on function public.orders_for_email(text, text) from public;
revoke all on function public.claim_order_email(text, text) from public;
revoke all on function public.release_order_email(text, text) from public;
grant execute on function public.start_email_login(text, text, text) to anon, authenticated;
grant execute on function public.verify_email_login(text, text, text) to anon, authenticated;
grant execute on function public.orders_for_email(text, text) to anon, authenticated;
grant execute on function public.claim_order_email(text, text) to anon, authenticated;
grant execute on function public.release_order_email(text, text) to anon, authenticated;
