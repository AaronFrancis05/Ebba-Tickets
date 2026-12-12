import { cache } from "react"
import { auth } from "@clerk/nextjs/server"
import { createPublicSupabaseClient, createSupabaseClient } from "@/utils/supabase"

const EVENT_FIELDS =
  "id, slug, name, venue, starts_at, about, status, created_at, ticket_types(id, name, price_ugx, quantity, sold, sort_order), orders(status, payment_provider, total_ugx)"

function withTotals({ orders, ...event }) {
  const tiers = [...(event.ticket_types ?? [])].sort((a, b) => a.sort_order - b.sort_order)
  // Revenue is money actually paid: test-mode orders take seats but bring in nothing.
  const paid = (orders ?? []).filter((o) => o.status === "paid" && o.payment_provider !== "test")
  return {
    ...event,
    ticket_types: tiers,
    capacity: tiers.reduce((n, t) => n + t.quantity, 0),
    sold: tiers.reduce((n, t) => n + t.sold, 0),
    revenue: paid.reduce((n, o) => n + o.total_ugx, 0),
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

/** A guest's ticket by its link token (the link is the ticket). Returns { ticket: null } if unknown. */
export const getTicketByToken = cache(async (token) => {
  if (typeof token !== "string" || !/^[0-9a-f]{32}$/.test(token)) return { ticket: null, error: null }
  try {
    const supabase = createPublicSupabaseClient()
    const { data, error } = await supabase.rpc("get_ticket", { p_token: token })
    if (error) return { ticket: null, error }
    return { ticket: data ?? null, error: null }
  } catch (error) {
    return { ticket: null, error }
  }
})

/** The organizer's tickets for one event (guest list and, later, purchases), newest first. */
export async function listTickets(eventId) {
  try {
    const supabase = createSupabaseClient()
    const { data, error } = await supabase
      .from("tickets")
      .select("id, ticket_type_id, holder_name, source, token, checked_in_at, checked_in_gate, checked_in_by, created_at")
      .eq("event_id", eventId)
      .order("created_at", { ascending: false })
    if (error) return { tickets: [], error }
    return { tickets: data, error: null }
  } catch (error) {
    return { tickets: [], error }
  }
}

/** The organizer's orders for one event with their line items, newest first. */
export async function listOrders(eventId) {
  try {
    const supabase = createSupabaseClient()
    const { data, error } = await supabase
      .from("orders")
      .select("id, buyer_name, buyer_phone, buyer_email, status, total_ugx, payment_provider, token, expires_at, paid_at, created_at, order_items(ticket_type_id, quantity, unit_price_ugx), payments(outcome, amount_ugx)")
      .eq("event_id", eventId)
      .order("created_at", { ascending: false })
      .limit(1000)
    if (error) return { orders: [], error }
    return { orders: data, error: null }
  } catch (error) {
    return { orders: [], error }
  }
}

/** A gate staff scanner link by its token: { label, event_name, starts_at, status }. */
export const getGateByToken = cache(async (token) => {
  if (typeof token !== "string" || !/^[0-9a-f]{32}$/.test(token)) return { gate: null, error: null }
  try {
    const { data, error } = await createPublicSupabaseClient().rpc("get_gate", { p_token: token })
    if (error) return { gate: null, error }
    return { gate: data ?? null, error: null }
  } catch (error) {
    return { gate: null, error }
  }
})

/** The organizer's scanner links for one event, oldest first. */
export async function listGateLinks(eventId) {
  try {
    const supabase = createSupabaseClient()
    const { data, error } = await supabase
      .from("gate_links")
      .select("id, label, token, revoked_at, created_at")
      .eq("event_id", eventId)
      .order("created_at", { ascending: true })
    if (error) return { links: [], error }
    return { links: data, error: null }
  } catch (error) {
    return { links: [], error }
  }
}

/**
 * True when the signed-in visitor organizes this event. Public pages use it to switch
 * on test-mode payment for the organizer only. Never throws: false on any failure.
 */
export async function isEventOrganizer(eventId) {
  try {
    if (!(await auth()).userId) return false
    const { data } = await createSupabaseClient().from("events").select("id").eq("id", eventId).maybeSingle()
    return Boolean(data)
  } catch {
    return false
  }
}

/** Whether paid checkout is open to every buyer (see private.settings 'payments_open'). */
export const paidCheckoutOpen = cache(async () => {
  try {
    const { data, error } = await createPublicSupabaseClient().rpc("paid_checkout_open")
    return !error && data === true
  } catch {
    return false
  }
})

/** A buyer's order by its link token (see get_order). Cached per request. */
export const getOrderByToken = cache(async (token) => {
  if (typeof token !== "string" || !/^[0-9a-f]{32}$/.test(token)) return { order: null, error: null }
  try {
    const { data, error } = await createPublicSupabaseClient().rpc("get_order", { p_token: token })
    if (error) return { order: null, error }
    return { order: data ?? null, error: null }
  } catch (error) {
    return { order: null, error }
  }
})

/** True when the signed-in visitor organizes the event this order is for. */
export async function isOrderOrganizer(token) {
  try {
    if (!(await auth()).userId) return false
    const { data } = await createSupabaseClient().from("orders").select("id").eq("token", token).maybeSingle()
    return Boolean(data)
  } catch {
    return false
  }
}
