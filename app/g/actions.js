"use server"

import { createPublicSupabaseClient } from "@/utils/supabase"

const TOKEN = /^[0-9a-f]{32}$/

/** Check-in through a gate staff link. Always resolves to a result the scanner can show. */
export async function gateCheckIn(token, code) {
  if (typeof token !== "string" || !TOKEN.test(token) || typeof code !== "string" || code.length > 200) {
    return { result: "error", message: "This scanner link doesn't work. Ask the organizer for a new one." }
  }
  try {
    const { data, error } = await createPublicSupabaseClient().rpc("gate_check_in", { p_token: token, p_code: code })
    if (error) {
      console.error("gate_check_in failed", error)
      return { result: "error" }
    }
    return data
  } catch (error) {
    console.error("gate_check_in failed", error)
    return { result: "error" }
  }
}

/** "N / M checked in" for the gate staff header; null once the link stops working. */
export async function gateCounts(token) {
  if (typeof token !== "string" || !TOKEN.test(token)) return null
  try {
    const { data, error } = await createPublicSupabaseClient().rpc("gate_counts", { p_token: token })
    return error ? null : data
  } catch {
    return null
  }
}
