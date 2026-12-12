-- Organizers' order list embeds order_items and payments. Their read policies
-- look up orders.organizer_id, which runs with the organizer's own privileges,
-- so that column must be readable (rows are still limited to their own orders).
grant select (organizer_id) on public.orders to authenticated;

-- Payments and payouts are only written by security definer functions.
-- Drop the broad default privileges (TRUNCATE ignores row level security).
revoke all on public.payments, public.payouts, public.payout_accounts from anon, authenticated;
grant select on public.payments to authenticated;
grant select on public.payouts to authenticated;
grant select, insert, update on public.payout_accounts to authenticated;
