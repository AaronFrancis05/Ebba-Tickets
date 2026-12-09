"use server"

import { createPublicSupabaseClient, createSupabaseClient } from "@/utils/supabase"

const TOKEN = /^[0-9a-f]{32}$/

/** Test-mode payment (organizer only). Returns { error } or { error: null }. */
export async function payOrderTest(token) {
  if (typeof token !== "string" || !TOKEN.test(token)) return { error: "This order link doesn't work." }
  try {
    const { data, error } = await createSupabaseClient().rpc("pay_order_test", { p_token: token })
    if (error) {
      console.error("pay_order_test failed", error)
      return { error: "We couldn't complete the payment. Try again." }
    }
    if (data?.error === "expired") return { error: "The 15-minute hold ran out, so the tickets went back on sale." }
    if (data?.error === "not_allowed") return { error: "Only the organizer can use test payments. Sign in and try again." }
    if (data?.error) return { error: null } // already paid or cancelled: the page refresh shows it
    return { error: null }
  } catch (error) {
    console.error("pay_order_test failed", error)
    return { error: "We couldn't reach the server. Check your connection and try again." }
  }
}

/** The buyer gives up before paying: release the hold. */
export async function cancelOrder(token) {
  if (typeof token !== "string" || !TOKEN.test(token)) return { error: "This order link doesn't work." }
  try {
    const { error } = await createPublicSupabaseClient().rpc("cancel_order", { p_token: token })
    if (error) {
      console.error("cancel_order failed", error)
      return { error: "We couldn't cancel the order. Try again." }
    }
    return { error: null }
  } catch {
    return { error: "We couldn't reach the server. Check your connection and try again." }
  }
}
