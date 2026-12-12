-- Organizers see the buyer's email in their orders list. Row-level security
-- already limits them to orders for their own events.
grant select (buyer_email) on public.orders to authenticated;
