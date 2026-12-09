"use server"

import { redirect } from "next/navigation"
import { revalidatePath } from "next/cache"
import { createSupabaseClient } from "@/utils/supabase"

const isWhole = (v, min) => typeof v === "string" && /^\d+$/.test(v.trim()) && Number(v) >= min

/**
 * Creates a draft event and its ticket types in one transaction (create_event RPC).
 * Returns { error } on failure; redirects to the new event on success.
 */
export async function createEvent(input) {
  const name = String(input?.name ?? "").trim()
  const venue = String(input?.venue ?? "").trim()
  const about = String(input?.about ?? "").trim()
  const date = String(input?.date ?? "")
  const time = String(input?.time ?? "")
  const tiers = Array.isArray(input?.tiers) ? input.tiers : []

  // Same rules as the form; the database enforces them again with check constraints.
  if (!name || !venue || !/^\d{4}-\d{2}-\d{2}$/.test(date) || !/^\d{2}:\d{2}$/.test(time) || tiers.length === 0) {
    return { error: "Some event details are missing. Check the highlighted fields and try again." }
  }
  if (tiers.some((t) => !String(t.name ?? "").trim() || !isWhole(t.price, 0) || !isWhole(t.qty, 1))) {
    return { error: "Each ticket type needs a name, a whole-number price and a quantity of at least 1." }
  }

  let supabase
  try {
    supabase = createSupabaseClient()
  } catch {
    return { error: "Saving isn't available right now because the database isn't connected. Your details are still on this page." }
  }

  // Organizers pick a Kampala date and time (UTC+3, no daylight saving).
  const startsAt = `${date}T${time}:00+03:00`

  const { data: eventId, error } = await supabase.rpc("create_event", {
    p_name: name,
    p_venue: venue,
    p_starts_at: startsAt,
    p_about: about || null,
    p_ticket_types: tiers.map((t, i) => ({
      name: String(t.name).trim(),
      price_ugx: Number(t.price),
      quantity: Number(t.qty),
      sort_order: i,
    })),
  })

  if (error) {
    console.error("create_event failed", error)
    return { error: "We couldn't save your event. Your details are still on this page, so you can try again." }
  }

  revalidatePath("/events")
  redirect(`/events/${eventId}?created=1`)
}

/**
 * Publishes or unpublishes one of the organizer's events.
 * The database refuses to publish an event that has started or has no ticket types,
 * and row-level security limits the update to the organizer's own events.
 * Returns { error } with a message for the organizer, or { error: null }.
 */
export async function setEventStatus(id, status) {
  if (typeof id !== "string" || !["draft", "published"].includes(status)) {
    return { error: "That change isn't possible. Reload the page and try again." }
  }

  let supabase
  try {
    supabase = createSupabaseClient()
  } catch {
    return { error: "This isn't available right now because the database isn't connected." }
  }

  const { data, error } = await supabase.from("events").update({ status }).eq("id", id).select("id, slug").maybeSingle()

  if (error) {
    // Publishing rules raised by the database come back as readable messages (errcode 22023).
    if (error.code === "22023") return { error: `${error.message}.` }
    console.error("setEventStatus failed", error)
    return {
      error: status === "published"
        ? "We couldn't publish this event. Try again in a moment."
        : "We couldn't unpublish this event. Try again in a moment.",
    }
  }
  if (!data) return { error: "We couldn't find this event. It may have been deleted." }

  revalidatePath("/events")
  revalidatePath(`/events/${id}`)
  revalidatePath(`/e/${data.slug}`)
  return { error: null }
}

/**
 * Guest list: issues a free ticket to a named guest (issue_guest_ticket RPC).
 * Returns { error } or { error: null, token } so the organizer can share the link.
 */
export async function addGuest(eventId, ticketTypeId, holderName) {
  const name = String(holderName ?? "").trim()
  if (!name) return { error: "Enter the guest's name." }
  if (name.length > 100) return { error: "Keep the name under 100 characters." }
  if (typeof eventId !== "string" || typeof ticketTypeId !== "string" || !ticketTypeId) {
    return { error: "Choose a ticket type." }
  }

  let supabase
  try {
    supabase = createSupabaseClient()
  } catch {
    return { error: "This isn't available right now because the database isn't connected." }
  }

  const { data: token, error } = await supabase.rpc("issue_guest_ticket", {
    p_event_id: eventId,
    p_ticket_type_id: ticketTypeId,
    p_holder_name: name,
  })
  if (error) {
    if (error.code === "22023") return { error: `${error.message}.` }
    console.error("issue_guest_ticket failed", error)
    return { error: "We couldn't add this guest. Try again in a moment." }
  }

  revalidatePath(`/events/${eventId}`)
  return { error: null, token }
}

/** A scanner link for one helper at the gate. Returns { error } or { error: null, token }. */
export async function createGateLink(eventId, label) {
  const name = String(label ?? "").trim()
  if (!name) return { error: "Enter who this link is for, like \"Main gate – Moses\"." }
  if (name.length > 60) return { error: "Keep it under 60 characters." }
  if (typeof eventId !== "string") return { error: "Something went wrong. Reload the page and try again." }

  let supabase
  try {
    supabase = createSupabaseClient()
  } catch {
    return { error: "This isn't available right now because the database isn't connected." }
  }

  const { data, error } = await supabase.from("gate_links").insert({ event_id: eventId, label: name }).select("token").single()
  if (error) {
    console.error("create gate link failed", error)
    return { error: "We couldn't create this link. Try again in a moment." }
  }

  revalidatePath(`/events/${eventId}`)
  return { error: null, token: data.token }
}

/** Stops a scanner link working straight away. It can't be switched back on. */
export async function switchOffGateLink(eventId, linkId) {
  if (typeof eventId !== "string" || typeof linkId !== "string") return { error: "Something went wrong. Reload the page and try again." }

  let supabase
  try {
    supabase = createSupabaseClient()
  } catch {
    return { error: "This isn't available right now because the database isn't connected." }
  }

  const { data, error } = await supabase
    .from("gate_links")
    .update({ revoked_at: new Date().toISOString() })
    .eq("id", linkId)
    .eq("event_id", eventId)
    .is("revoked_at", null)
    .select("id")
  if (error || !data?.length) {
    if (error) console.error("switch off gate link failed", error)
    return { error: "We couldn't switch this link off. Reload the page and try again." }
  }

  revalidatePath(`/events/${eventId}`)
  return { error: null }
}
