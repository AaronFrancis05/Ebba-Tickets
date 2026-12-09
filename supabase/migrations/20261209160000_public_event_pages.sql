-- Public event pages.
-- 1. Every event gets a short, shareable slug (e.g. friday-live-on-the-rooftop-k3x9a).
--    It is set once when the event is created and never changes, so shared links keep working.
-- 2. Organizers publish and unpublish events. The database refuses to publish an event
--    that has already started or has no ticket types.
-- 3. Anonymous guests can read published events and their ticket types, limited to the
--    columns a public page needs (never organizer_id).

-- Slug ----------------------------------------------------------------------

create or replace function public.slugify(p_text text)
returns text
language sql
immutable
set search_path = ''
as $$
  select coalesce(
    nullif(btrim(left(regexp_replace(lower(coalesce(p_text, '')), '[^a-z0-9]+', '-', 'g'), 48), '-'), ''),
    'event'
  )
$$;

alter table public.events add column slug text;

create or replace function public.set_event_slug()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.slug is null then
    new.slug := public.slugify(new.name) || '-' || substr(replace(gen_random_uuid()::text, '-', ''), 1, 5);
  end if;
  return new;
end;
$$;

create trigger events_set_slug
before insert on public.events
for each row execute function public.set_event_slug();

update public.events set slug = public.slugify(name) || '-' || substr(replace(gen_random_uuid()::text, '-', ''), 1, 5)
where slug is null;

alter table public.events
  alter column slug set not null,
  add constraint events_slug_key unique (slug),
  add constraint events_slug_format check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$' and char_length(slug) <= 60);

-- Publishing rules ----------------------------------------------------------

create or replace function public.check_event_publish()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.status = 'published' and (tg_op = 'INSERT' or old.status is distinct from 'published') then
    if new.starts_at <= now() then
      raise exception 'This event has already started, so it can''t be published' using errcode = '22023';
    end if;
    if not exists (select 1 from public.ticket_types t where t.event_id = new.id) then
      raise exception 'Add at least one ticket type before publishing' using errcode = '22023';
    end if;
  end if;
  return new;
end;
$$;

create trigger events_check_publish
before insert or update of status on public.events
for each row execute function public.check_event_publish();

-- Organizer privileges: narrow table-wide grants to the columns they may set.
-- slug and organizer_id are never written by the client.
revoke insert, update on public.events from authenticated;
grant insert (name, venue, starts_at, about) on public.events to authenticated;
grant update (name, venue, starts_at, about, status) on public.events to authenticated;

-- Anonymous read access to published events -------------------------------

grant select (id, slug, name, venue, starts_at, about, status) on public.events to anon;
grant select (id, event_id, name, price_ugx, quantity, sold, sort_order) on public.ticket_types to anon;

create policy "Anyone reads published events" on public.events
  for select to anon
  using (status = 'published');

create policy "Anyone reads ticket types of published events" on public.ticket_types
  for select to anon
  using (
    exists (
      select 1 from public.events e
      where e.id = event_id and e.status = 'published'
    )
  );
