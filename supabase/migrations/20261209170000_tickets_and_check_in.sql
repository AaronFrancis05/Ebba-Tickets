-- Tickets, live codes and gate check-in.
--
-- Live codes: each ticket has a private `secret`. The guest's ticket page computes
--   mac = HMAC-SHA256(key = secret, message = "<ticket id>.<window>")   (hex)
-- where window = floor(unix seconds / 30). The QR code carries
--   E1.<ticket id>.<window>.<first 10 hex chars of mac>
-- and the screen shows the first 7 hex chars (upper case) as a code that can be typed in.
-- A screenshot carries an old window, so the gate rejects it once it is more than
-- one window old. Codes are computed on the phone, so tickets work with a weak signal.
--
-- Guests reach their ticket with an unguessable link token. Organizers never write
-- tickets directly: they use issue_guest_ticket (guest list) and check_in (gate).

create extension if not exists pgcrypto with schema extensions;

create table public.tickets (
  id uuid primary key default gen_random_uuid(),
  event_id uuid not null references public.events (id) on delete cascade,
  ticket_type_id uuid not null references public.ticket_types (id) on delete cascade,
  organizer_id text not null,
  holder_name text not null check (char_length(btrim(holder_name)) between 1 and 100),
  source text not null default 'guest_list' check (source in ('guest_list', 'purchase')),
  token text not null unique default encode(extensions.gen_random_bytes(16), 'hex'),
  secret text not null default encode(extensions.gen_random_bytes(32), 'hex'),
  checked_in_at timestamptz,
  created_at timestamptz not null default now()
);

create index tickets_event_idx on public.tickets (event_id, created_at);
create index tickets_ticket_type_idx on public.tickets (ticket_type_id);
create index tickets_organizer_idx on public.tickets (organizer_id);

alter table public.tickets enable row level security;

create policy "Organizers read own tickets" on public.tickets
  for select to authenticated
  using (organizer_id = ((select auth.jwt()) ->> 'sub'));

-- Organizers can list their tickets (including the link token, so they can share it),
-- but never read the secret and never write rows directly.
revoke all on public.tickets from anon, authenticated;
grant select (id, event_id, ticket_type_id, holder_name, source, token, checked_in_at, created_at)
  on public.tickets to authenticated;

-- Guest list: a free ticket issued by the organizer. Doesn't change ticket_types.sold.
create or replace function public.issue_guest_ticket(p_event_id uuid, p_ticket_type_id uuid, p_holder_name text)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_sub text := (select auth.jwt()) ->> 'sub';
  v_token text;
begin
  if v_sub is null then
    raise exception 'Sign in to add guests' using errcode = '42501';
  end if;
  if not exists (
    select 1 from public.ticket_types t
    join public.events e on e.id = t.event_id
    where t.id = p_ticket_type_id and e.id = p_event_id and e.organizer_id = v_sub
  ) then
    raise exception 'That ticket type isn''t part of this event' using errcode = '22023';
  end if;

  insert into public.tickets (event_id, ticket_type_id, organizer_id, holder_name, source)
  values (p_event_id, p_ticket_type_id, v_sub, btrim(p_holder_name), 'guest_list')
  returning token into v_token;

  return v_token;
end;
$$;

revoke all on function public.issue_guest_ticket(uuid, uuid, text) from public, anon;
grant execute on function public.issue_guest_ticket(uuid, uuid, text) to authenticated;

-- The guest's ticket page: everything needed to show the ticket and compute its codes.
-- Anyone with the link token can open it (the link is the ticket).
create or replace function public.get_ticket(p_token text)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select jsonb_build_object(
    'id', k.id,
    'secret', k.secret,
    'holder_name', k.holder_name,
    'checked_in_at', k.checked_in_at,
    'ticket_type', t.name,
    'price_ugx', t.price_ugx,
    'source', k.source,
    'event_name', e.name,
    'event_slug', e.slug,
    'venue', e.venue,
    'starts_at', e.starts_at,
    'server_now', now()
  )
  from public.tickets k
  join public.ticket_types t on t.id = k.ticket_type_id
  join public.events e on e.id = k.event_id
  where k.token = p_token
$$;

revoke all on function public.get_ticket(text) from public;
grant execute on function public.get_ticket(text) to anon, authenticated;

-- Gate check-in. p_code is either a scanned QR payload (E1.<id>.<window>.<mac10>)
-- or a 7-character code typed in by hand. Returns a result for the scanner:
--   valid | already | expired | other_event | invalid
create or replace function public.check_in(p_event_id uuid, p_code text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_sub text := (select auth.jwt()) ->> 'sub';
  v_now_w bigint := floor(extract(epoch from now()) / 30);
  v_code text := btrim(coalesce(p_code, ''));
  v_parts text[];
  v_id uuid;
  v_w bigint;
  v_mac text;
  v_ticket record;
  v_checked timestamptz;
  v_other text;
begin
  if v_sub is null or not exists (
    select 1 from public.events e where e.id = p_event_id and e.organizer_id = v_sub
  ) then
    raise exception 'You can only check in guests for your own events' using errcode = '42501';
  end if;

  if v_code ~ '^E1\.[0-9a-f-]{36}\.[0-9]{1,12}\.[0-9a-f]{10}$' then
    -- Scanned QR code
    v_parts := string_to_array(v_code, '.');
    v_id := v_parts[2]::uuid;
    v_w := v_parts[3]::bigint;
    v_mac := v_parts[4];

    select k.id, k.event_id, k.holder_name, k.checked_in_at, k.secret, t.name as ticket_type
      into v_ticket
    from public.tickets k join public.ticket_types t on t.id = k.ticket_type_id
    where k.id = v_id;

    if v_ticket.id is null
       or left(encode(extensions.hmac(v_id::text || '.' || v_w::text, v_ticket.secret, 'sha256'), 'hex'), 10) <> v_mac then
      return jsonb_build_object('result', 'invalid');
    end if;

    if v_ticket.event_id <> p_event_id then
      select e.name into v_other from public.events e where e.id = v_ticket.event_id;
      return jsonb_build_object('result', 'other_event', 'event_name', v_other);
    end if;

    if v_w < v_now_w - 1 then
      return jsonb_build_object(
        'result', 'expired',
        'holder_name', v_ticket.holder_name,
        'ticket_type', v_ticket.ticket_type,
        'expired_seconds', (v_now_w - v_w - 1) * 30
      );
    end if;
    if v_w > v_now_w + 1 then
      -- Code from the future: the guest's phone clock is far off. Treat as not valid.
      return jsonb_build_object('result', 'invalid');
    end if;

  elsif upper(v_code) ~ '^[0-9A-F]{7}$' then
    -- Code typed in by hand: match it against this event's tickets for the current windows.
    select k.id, k.event_id, k.holder_name, k.checked_in_at, k.secret, t.name as ticket_type
      into v_ticket
    from public.tickets k join public.ticket_types t on t.id = k.ticket_type_id
    cross join generate_series(v_now_w - 1, v_now_w + 1) as w
    where k.event_id = p_event_id
      and upper(left(encode(extensions.hmac(k.id::text || '.' || w::text, k.secret, 'sha256'), 'hex'), 7)) = upper(v_code)
    limit 1;

    if v_ticket.id is null then
      return jsonb_build_object('result', 'invalid', 'manual', true);
    end if;

  else
    return jsonb_build_object('result', 'invalid');
  end if;

  -- Valid code: check in once. The conditional update makes two gates scanning the same
  -- ticket at the same moment safe: only one of them succeeds.
  update public.tickets set checked_in_at = now()
  where id = v_ticket.id and checked_in_at is null
  returning checked_in_at into v_checked;

  if v_checked is null then
    select k.checked_in_at into v_checked from public.tickets k where k.id = v_ticket.id;
    return jsonb_build_object(
      'result', 'already',
      'holder_name', v_ticket.holder_name,
      'ticket_type', v_ticket.ticket_type,
      'checked_in_at', v_checked
    );
  end if;

  return jsonb_build_object(
    'result', 'valid',
    'holder_name', v_ticket.holder_name,
    'ticket_type', v_ticket.ticket_type,
    'checked_in_at', v_checked
  );
end;
$$;

revoke all on function public.check_in(uuid, text) from public, anon;
grant execute on function public.check_in(uuid, text) to authenticated;
