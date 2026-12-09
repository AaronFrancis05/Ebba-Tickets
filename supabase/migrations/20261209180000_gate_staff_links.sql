-- Scanner links for gate staff.
--
-- An organizer creates one link per helper ("Gate 1 – Moses"). Anyone holding the link
-- can check in tickets for that one event and nothing else: they can't list guests or
-- see other events. A link stops working when the organizer switches it off, or by
-- itself 2 days after the event starts.
--
-- Organizer and gate check-ins share one implementation (private.check_in_code) and
-- every check-in records which gate let the guest in (null = the organizer).

create schema if not exists private;
revoke all on schema private from public, anon, authenticated;

create table public.gate_links (
  id uuid primary key default gen_random_uuid(),
  event_id uuid not null references public.events (id) on delete cascade,
  organizer_id text not null default (auth.jwt() ->> 'sub'),
  label text not null check (char_length(btrim(label)) between 1 and 60),
  token text not null unique default encode(extensions.gen_random_bytes(16), 'hex'),
  revoked_at timestamptz,
  created_at timestamptz not null default now()
);

create index gate_links_event_idx on public.gate_links (event_id, created_at);
create index gate_links_organizer_idx on public.gate_links (organizer_id);

alter table public.gate_links enable row level security;

create policy "Organizers read own gate links" on public.gate_links
  for select to authenticated
  using (organizer_id = ((select auth.jwt()) ->> 'sub'));

create policy "Organizers create gate links for own events" on public.gate_links
  for insert to authenticated
  with check (
    organizer_id = ((select auth.jwt()) ->> 'sub')
    and exists (
      select 1 from public.events e
      where e.id = event_id and e.organizer_id = ((select auth.jwt()) ->> 'sub')
    )
  );

create policy "Organizers switch off own gate links" on public.gate_links
  for update to authenticated
  using (organizer_id = ((select auth.jwt()) ->> 'sub'))
  with check (organizer_id = ((select auth.jwt()) ->> 'sub'));

revoke all on public.gate_links from anon, authenticated;
grant select (id, event_id, label, token, revoked_at, created_at) on public.gate_links to authenticated;
grant insert (event_id, label) on public.gate_links to authenticated;
grant update (revoked_at) on public.gate_links to authenticated;

-- Who let each guest in. The label is copied so history survives renames.
alter table public.tickets
  add column checked_in_gate uuid references public.gate_links (id) on delete set null,
  add column checked_in_by text;

grant select (checked_in_gate, checked_in_by) on public.tickets to authenticated;

-- Shared check-in. Callers must have already checked that they may scan for p_event_id.
-- p_code is either a scanned QR payload (E1.<id>.<window>.<mac10>) or a 7-character
-- code typed in by hand. Returns: valid | already | expired | other_event | invalid.
create or replace function private.check_in_code(p_event_id uuid, p_code text, p_gate uuid, p_by text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_now_w bigint := floor(extract(epoch from now()) / 30);
  v_code text := btrim(coalesce(p_code, ''));
  v_parts text[];
  v_id uuid;
  v_w bigint;
  v_mac text;
  v_ticket record;
  v_checked timestamptz;
  v_by text;
  v_other text;
begin
  if v_code ~ '^E1\.[0-9a-f-]{36}\.[0-9]{1,12}\.[0-9a-f]{10}$' then
    -- Scanned QR code
    v_parts := string_to_array(v_code, '.');
    v_id := v_parts[2]::uuid;
    v_w := v_parts[3]::bigint;
    v_mac := v_parts[4];

    select k.id, k.event_id, k.holder_name, k.secret, t.name as ticket_type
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
    select k.id, k.event_id, k.holder_name, k.secret, t.name as ticket_type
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
  update public.tickets
     set checked_in_at = now(), checked_in_gate = p_gate, checked_in_by = p_by
   where id = v_ticket.id and checked_in_at is null
  returning checked_in_at into v_checked;

  if v_checked is null then
    select k.checked_in_at, k.checked_in_by into v_checked, v_by from public.tickets k where k.id = v_ticket.id;
    return jsonb_build_object(
      'result', 'already',
      'holder_name', v_ticket.holder_name,
      'ticket_type', v_ticket.ticket_type,
      'checked_in_at', v_checked,
      'checked_in_by', coalesce(v_by, 'the organizer')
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

revoke all on function private.check_in_code(uuid, text, uuid, text) from public, anon, authenticated;

-- Organizer scanner (signed in): same contract as before.
create or replace function public.check_in(p_event_id uuid, p_code text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_sub text := (select auth.jwt()) ->> 'sub';
begin
  if v_sub is null or not exists (
    select 1 from public.events e where e.id = p_event_id and e.organizer_id = v_sub
  ) then
    raise exception 'You can only check in guests for your own events' using errcode = '42501';
  end if;
  return private.check_in_code(p_event_id, p_code, null, null);
end;
$$;

revoke all on function public.check_in(uuid, text) from public, anon;
grant execute on function public.check_in(uuid, text) to authenticated;

-- A gate link is usable until switched off, and at most 2 days after the event starts.
create or replace function private.gate_status(p_revoked_at timestamptz, p_starts_at timestamptz)
returns text
language sql
stable
set search_path = ''
as $$
  select case
    when p_revoked_at is not null then 'switched_off'
    when now() > p_starts_at + interval '2 days' then 'expired'
    else 'active'
  end
$$;

revoke all on function private.gate_status(timestamptz, timestamptz) from public, anon, authenticated;

-- The gate staff page: which event and gate this link is for, and whether it still works.
create or replace function public.get_gate(p_token text)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select jsonb_build_object(
    'label', g.label,
    'event_name', e.name,
    'starts_at', e.starts_at,
    'status', private.gate_status(g.revoked_at, e.starts_at)
  )
  from public.gate_links g
  join public.events e on e.id = g.event_id
  where g.token = p_token
$$;

revoke all on function public.get_gate(text) from public;
grant execute on function public.get_gate(text) to anon, authenticated;

-- Check in through a gate link. Errors come back as a result the scanner can show.
create or replace function public.gate_check_in(p_token text, p_code text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_gate record;
begin
  select g.id, g.event_id, g.label, private.gate_status(g.revoked_at, e.starts_at) as status
    into v_gate
  from public.gate_links g join public.events e on e.id = g.event_id
  where g.token = p_token;

  if v_gate.id is null or v_gate.status = 'switched_off' then
    return jsonb_build_object('result', 'error', 'message', 'This scanner link was switched off. Ask the organizer for a new one.');
  end if;
  if v_gate.status = 'expired' then
    return jsonb_build_object('result', 'error', 'message', 'This scanner link has expired. Ask the organizer for a new one.');
  end if;

  return private.check_in_code(v_gate.event_id, p_code, v_gate.id, v_gate.label);
end;
$$;

revoke all on function public.gate_check_in(text, text) from public;
grant execute on function public.gate_check_in(text, text) to anon, authenticated;

-- "N / M checked in" for the gate staff header.
create or replace function public.gate_counts(p_token text)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select jsonb_build_object(
    'total', count(k.id),
    'checked', count(k.checked_in_at)
  )
  from public.gate_links g
  join public.events e on e.id = g.event_id
  left join public.tickets k on k.event_id = g.event_id
  where g.token = p_token
    and private.gate_status(g.revoked_at, e.starts_at) = 'active'
  group by g.id
$$;

revoke all on function public.gate_counts(text) from public;
grant execute on function public.gate_counts(text) to anon, authenticated;
