import { createSupabaseClient } from "@/utils/supabase"

const EVENT_FIELDS =
  "id, name, venue, starts_at, about, status, created_at, ticket_types(id, name, price_ugx, quantity, sold, sort_order)"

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
