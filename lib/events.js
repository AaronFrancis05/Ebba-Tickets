import { cache } from "react"
import { createPublicSupabaseClient, createSupabaseClient } from "@/utils/supabase"

const EVENT_FIELDS =
  "id, slug, name, venue, starts_at, about, status, created_at, ticket_types(id, name, price_ugx, quantity, sold, sort_order)"

function withTotals(event) {
  const tiers = [...(event.ticket_types ?? [])].sort((a, b) => a.sort_order - b.sort_order)
  return {
    ...event,
    ticket_types: tiers,
    capacity: tiers.reduce((n, t) => n + t.quantity, 0),
    sold: tiers.reduce((n, t) => n + t.sold, 0),
    revenue: tiers.reduce((n, t) => n + t.sold * t.price_ugx, 0),
  }
}

/** All of the signed-in organizer's events, soonest first. Returns { events, error }. */
export async function listEvents() {
  try {
    const supabase = createSupabaseClient()
    const { data, error } = await supabase
      .from("events")
      .select(EVENT_FIELDS)
      .order("starts_at", { ascending: true })
    if (error) return { events: [], error }
    return { events: data.map(withTotals), error: null }
  } catch (error) {
    return { events: [], error }
  }
}

/** One event by id, or { event: null } if it doesn't exist or isn't this organizer's. */
export async function getEvent(id) {
  try {
    const supabase = createSupabaseClient()
    const { data, error } = await supabase.from("events").select(EVENT_FIELDS).eq("id", id).maybeSingle()
    if (error) {
      // An id that isn't a valid uuid is just "not found" for the user.
      if (error.code === "22P02") return { event: null, error: null }
      return { event: null, error }
    }
    return { event: data ? withTotals(data) : null, error: null }
  } catch (error) {
    return { event: null, error }
  }
}

const PUBLIC_FIELDS = "id, slug, name, venue, starts_at, about, status, ticket_types(id, name, price_ugx, quantity, sold, sort_order)"

/**
 * A published event by its public slug, for guests. Returns { event: null } for drafts,
 * unknown slugs and malformed slugs. Cached per request (page and metadata share one query).
 */
export const getPublicEvent = cache(async (slug) => {
  if (typeof slug !== "string" || !/^[a-z0-9]+(-[a-z0-9]+)*$/.test(slug) || slug.length > 60) {
    return { event: null, error: null }
  }
  try {
    const supabase = createPublicSupabaseClient()
    const { data, error } = await supabase.from("events").select(PUBLIC_FIELDS).eq("slug", slug).maybeSingle()
    if (error) return { event: null, error }
    return { event: data ? withTotals(data) : null, error: null }
  } catch (error) {
    return { event: null, error }
  }
})
