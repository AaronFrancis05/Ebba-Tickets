import { createClient } from "@supabase/supabase-js"
import { auth } from "@clerk/nextjs/server"

/**
 * Server-side Supabase client for the signed-in organizer.
 *
 * Requests carry the user's Clerk session token, so Postgres row-level security
 * (auth.jwt()->>'sub') limits every query to that organizer's own rows.
 * Create a new client per request; never share one between users.
 */
export function createSupabaseClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_DEFAULT_KEY
  if (!url || !key) {
    throw new Error(
      "Supabase is not configured: set NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_PUBLISHABLE_DEFAULT_KEY."
    )
  }
  return createClient(url, key, {
    accessToken: async () => (await auth()).getToken(),
  })
}

/**
 * Supabase client for public pages (no session). It runs as the `anon` role, so
 * row-level security only returns published events and their ticket types.
 */
export function createPublicSupabaseClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_DEFAULT_KEY
  if (!url || !key) {
    throw new Error(
      "Supabase is not configured: set NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_PUBLISHABLE_DEFAULT_KEY."
    )
  }
  return createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } })
}
