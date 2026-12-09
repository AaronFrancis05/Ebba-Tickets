-- Same rules, written as ((select auth.jwt()) ->> 'sub') so the Supabase
-- performance advisor recognises the once-per-query form.
alter policy "Organizers read own events" on public.events
  using (organizer_id = ((select auth.jwt()) ->> 'sub'));
alter policy "Organizers create own events" on public.events
  with check (organizer_id = ((select auth.jwt()) ->> 'sub'));
alter policy "Organizers update own events" on public.events
  using (organizer_id = ((select auth.jwt()) ->> 'sub'))
  with check (organizer_id = ((select auth.jwt()) ->> 'sub'));
alter policy "Organizers delete own events" on public.events
  using (organizer_id = ((select auth.jwt()) ->> 'sub'));

alter policy "Organizers read own ticket types" on public.ticket_types
  using (organizer_id = ((select auth.jwt()) ->> 'sub'));
alter policy "Organizers create ticket types on own events" on public.ticket_types
  with check (
    organizer_id = ((select auth.jwt()) ->> 'sub')
    and exists (
      select 1 from public.events e
      where e.id = event_id and e.organizer_id = ((select auth.jwt()) ->> 'sub')
    )
  );
alter policy "Organizers update own ticket types" on public.ticket_types
  using (organizer_id = ((select auth.jwt()) ->> 'sub'))
  with check (organizer_id = ((select auth.jwt()) ->> 'sub'));
alter policy "Organizers delete own ticket types" on public.ticket_types
  using (organizer_id = ((select auth.jwt()) ->> 'sub'));
