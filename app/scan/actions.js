"use server"

import { createSupabaseClient } from "@/utils/supabase"

/**
 * Checks one scanned (or typed) code in at the gate. Always resolves to a result the
 * scanner can show: { result: valid | already | expired | other_event | invalid | error, ... }.
 */
export async function checkIn(eventId, code) {
  if (typeof eventId !== "string" || typeof code !== "string" || code.length > 200) {
    return { result: "invalid" }
  }
  try {
    const supabase = createSupabaseClient()
    const { data, error } = await supabase.rpc("check_in", { p_event_id: eventId, p_code: code })
    if (error) {
      console.error("check_in failed", error)
      return { result: "error", message: error.code === "42501" ? "You can only scan tickets for your own events." : null }
    }
    return data
  } catch (error) {
    console.error("check_in failed", error)
    return { result: "error" }
  }
}

/** Live count for the scanner header. */
export async function checkInCounts(eventId) {
  try {
    const supabase = createSupabaseClient()
    const [{ count: total }, { count: checked }] = await Promise.all([
      supabase.from("tickets").select("id", { count: "exact", head: true }).eq("event_id", eventId),
      supabase.from("tickets").select("id", { count: "exact", head: true }).eq("event_id", eventId).not("checked_in_at", "is", null),
    ])
    return { total: total ?? 0, checked: checked ?? 0 }
  } catch {
    return null
  }
}
