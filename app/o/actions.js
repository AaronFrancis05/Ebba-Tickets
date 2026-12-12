"use server"

import { headers } from "next/headers"

import { createCheckout, flutterwaveEnabled, getOrderForPayment, mobileMoneyMaxUGX, newTxRef } from "@/lib/flutterwave"
import { formatUGX } from "@/lib/format"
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

/** Opens Flutterwave's mobile money checkout. Returns { url } or { error }. */
export async function startPayment(token) {
  if (typeof token !== "string" || !TOKEN.test(token)) return { error: "This order link doesn't work." }
  if (!flutterwaveEnabled()) return { error: "Mobile money payments aren't switched on yet." }
  try {
    const { order, error } = await getOrderForPayment(token)
    if (error || !order) return { error: "We couldn't load your order. Try again." }
    if (order.status === "expired") return { error: "The 15-minute hold ran out, so the tickets went back on sale." }
    if (order.status !== "pending") return { error: null } // paid or cancelled: the page refresh shows it
    const max = mobileMoneyMaxUGX()
    if (order.total_ugx > max) {
      return { error: `One mobile money payment can be up to ${formatUGX(max)}. Cancel this order and buy the tickets in smaller orders.` }
    }

    const h = await headers()
    const host = h.get("x-forwarded-host") ?? h.get("host")
    const proto = h.get("x-forwarded-proto") ?? (host?.startsWith("127.0.0.1") || host?.startsWith("localhost") ? "http" : "https")
    const left = new Date(order.expires_at).getTime() - new Date(order.server_now).getTime()
    const n = order.tickets

    const { link, error: checkoutError } = await createCheckout({
      txRef: newTxRef(token),
      amount: order.total_ugx,
      phone: order.buyer_phone,
      name: order.buyer_name,
      redirectUrl: `${proto}://${host}/o/${token}/paid`,
      minutes: Math.ceil(left / 60000),
      title: order.event_name.slice(0, 60),
      description: `${n} ${n === 1 ? "ticket" : "tickets"} · ${formatUGX(order.total_ugx)}`,
    })
    if (checkoutError) return { error: "We couldn't open mobile money checkout. Try again in a moment." }
    return { url: link }
  } catch (error) {
    console.error("startPayment failed", error)
    return { error: "We couldn't reach the payment service. Check your connection and try again." }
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
