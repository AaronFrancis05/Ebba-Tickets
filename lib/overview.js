import { createSupabaseClient } from "@/utils/supabase"
import { listEvents } from "@/lib/events"

// The organizer's overview: totals across every event, what's coming up and what needs
// a hand. Test-mode orders take seats but never count as revenue (see lib/sales.js).

/** Totals for the overview. `now` is a timestamp, passed in so server and preview agree. */
export function summarizeOverview(events, checkedIn, now) {
  const upcoming = events
    .filter((e) => new Date(e.starts_at).getTime() > now)
    .sort((a, b) => new Date(a.starts_at) - new Date(b.starts_at))
  const onSale = upcoming.filter((e) => e.status === "published")
  const drafts = upcoming.filter((e) => e.status !== "published")
  const sold = events.reduce((n, e) => n + e.sold, 0)
  return {
    sold,
    revenue: events.reduce((n, e) => n + e.revenue, 0),
    checkedIn,
    onSale,
    drafts,
    upcoming,
    // Setup: has an event, it has ticket types, one is on sale (or has been).
    setup: {
      event: events.length > 0,
      tickets: events.some((e) => e.ticket_types.length > 0),
      published: events.some((e) => e.status === "published"),
    },
  }
}

/** Everything the overview needs. Returns { events, checkedIn, refunds, error }. */
export async function getOverview() {
  const { events, error } = await listEvents()
  if (error) return { events: [], checkedIn: 0, refunds: [], error }
  if (events.length === 0) return { events, checkedIn: 0, refunds: [], error: null }

  try {
    const supabase = createSupabaseClient()
    const [checked, refunds] = await Promise.all([
      supabase.from("tickets").select("id", { count: "exact", head: true }).not("checked_in_at", "is", null),
      supabase
        .from("payments")
        .select("provider_tx_id, amount_ugx, created_at, orders(buyer_name, buyer_phone, event_id)")
        .eq("outcome", "refund_due")
        .order("created_at", { ascending: false })
        .limit(20),
    ])
    // These are extras: if one fails, still show the events and sales.
    if (checked.error) console.error("overview check-in count failed", checked.error)
    if (refunds.error) console.error("overview refunds failed", refunds.error)
    const names = Object.fromEntries(events.map((e) => [e.id, e.name]))
    return {
      events,
      checkedIn: checked.count ?? 0,
      refunds: (refunds.data ?? []).map((r) => ({
        id: r.provider_tx_id,
        amount: r.amount_ugx,
        at: r.created_at,
        buyer: r.orders?.buyer_name ?? "A buyer",
        phone: r.orders?.buyer_phone ?? null,
        eventId: r.orders?.event_id,
        eventName: names[r.orders?.event_id] ?? "an event",
      })),
      error: null,
    }
  } catch (error) {
    console.error("overview extras failed", error)
    return { events, checkedIn: 0, refunds: [], error: null }
  }
}
