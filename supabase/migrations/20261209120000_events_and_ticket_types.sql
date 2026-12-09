-- Events and ticket types for Ebba Tickets organizers.
-- Auth: Clerk session tokens via Supabase third-party auth. The Clerk user id is
-- the JWT `sub` claim; every row is owned by one organizer and RLS limits
-- access to that organizer's own rows.

create table public.events (
  id uuid primary key default gen_random_uuid(),
  organizer_id text not null default (auth.jwt() ->> 'sub'),
  name text not null check (char_length(btrim(name)) between 1 and 200),
  venue text not null check (char_length(btrim(venue)) between 1 and 200),
  starts_at timestamptz not null,
  about text check (about is null or char_length(about) <= 5000),
  status text not null default 'draft' check (status in ('draft', 'published')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index events_organizer_starts_idx on public.events (organizer_id, starts_at);

create table public.ticket_types (
  id uuid primary key default gen_random_uuid(),
  event_id uuid not null references public.events (id) on delete cascade,
  organizer_id text not null default (auth.jwt() ->> 'sub'),
  name text not null check (char_length(btrim(name)) between 1 and 100),
  price_ugx integer not null check (price_ugx >= 0),
  quantity integer not null check (quantity > 0),
  sold integer not null default 0 check (sold >= 0 and sold <= quantity),
  sort_order integer not null default 0,
  created_at timestamptz not null default now()
);

create index ticket_types_event_idx on public.ticket_types (event_id, sort_order);
create index ticket_types_organizer_idx on public.ticket_types (organizer_id);

-- Keep updated_at current.
create or replace function public.touch_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

create trigger events_touch_updated_at
before update on public.events
for each row execute function public.touch_updated_at();

-- Row-level security: organizers only ever see and change their own rows.
alter table public.events enable row level security;
alter table public.ticket_types enable row level security;

create policy "Organizers read own events" on public.events
  for select to authenticated
  using (organizer_id = (select auth.jwt() ->> 'sub'));

create policy "Organizers create own events" on public.events
  for insert to authenticated
  with check (organizer_id = (select auth.jwt() ->> 'sub'));

create policy "Organizers update own events" on public.events
  for update to authenticated
  using (organizer_id = (select auth.jwt() ->> 'sub'))
  with check (organizer_id = (select auth.jwt() ->> 'sub'));

create policy "Organizers delete own events" on public.events
  for delete to authenticated
  using (organizer_id = (select auth.jwt() ->> 'sub'));

create policy "Organizers read own ticket types" on public.ticket_types
  for select to authenticated
  using (organizer_id = (select auth.jwt() ->> 'sub'));

create policy "Organizers create ticket types on own events" on public.ticket_types
  for insert to authenticated
  with check (
    organizer_id = (select auth.jwt() ->> 'sub')
    and exists (
      select 1 from public.events e
      where e.id = event_id and e.organizer_id = (select auth.jwt() ->> 'sub')
    )
  );

create policy "Organizers update own ticket types" on public.ticket_types
  for update to authenticated
  using (organizer_id = (select auth.jwt() ->> 'sub'))
  with check (organizer_id = (select auth.jwt() ->> 'sub'));

create policy "Organizers delete own ticket types" on public.ticket_types
  for delete to authenticated
  using (organizer_id = (select auth.jwt() ->> 'sub'));

-- Privileges. Anonymous visitors get nothing yet. Organizers can't write `sold`
-- directly: it will be changed only by the payment flow (server side).
revoke all on public.events, public.ticket_types from anon, authenticated;
grant select, insert, update, delete on public.events to authenticated;
grant select, delete on public.ticket_types to authenticated;
grant insert (event_id, name, price_ugx, quantity, sort_order) on public.ticket_types to authenticated;
grant update (name, price_ugx, quantity, sort_order) on public.ticket_types to authenticated;

-- Create an event and its ticket types in one transaction.
-- security invoker: runs with the caller's privileges, so the RLS above applies.
create or replace function public.create_event(
  p_name text,
  p_venue text,
  p_starts_at timestamptz,
  p_about text,
  p_ticket_types jsonb
)
returns uuid
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_event_id uuid;
begin
  if jsonb_typeof(p_ticket_types) is distinct from 'array' or jsonb_array_length(p_ticket_types) = 0 then
    raise exception 'An event needs at least one ticket type' using errcode = '22023';
  end if;

  insert into public.events (name, venue, starts_at, about)
  values (btrim(p_name), btrim(p_venue), p_starts_at, nullif(btrim(coalesce(p_about, '')), ''))
  returning id into v_event_id;

  insert into public.ticket_types (event_id, name, price_ugx, quantity, sort_order)
  select v_event_id, btrim(t.name), t.price_ugx, t.quantity, coalesce(t.sort_order, 0)
  from jsonb_to_recordset(p_ticket_types) as t(name text, price_ugx integer, quantity integer, sort_order integer);

  return v_event_id;
end;
$$;

revoke all on function public.create_event(text, text, timestamptz, text, jsonb) from public, anon;
grant execute on function public.create_event(text, text, timestamptz, text, jsonb) to authenticated;
