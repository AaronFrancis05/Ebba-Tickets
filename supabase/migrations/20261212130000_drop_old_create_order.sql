-- Checkout now always sends the buyer's email (20261212120000_buyer_email).
drop function if exists public.create_order(uuid, jsonb, text, text);
