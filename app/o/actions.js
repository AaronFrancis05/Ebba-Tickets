"use server"

import { headers } from "next/headers"

import { confirmOrderLater } from "@/lib/buyer"
import { chargeMobileMoney, flutterwaveEnabled, getOrderForPayment, mobileMoneyMaxUGX, newTxRef, settleByReference, tokenFromTxRef } from "@/lib/flutterwave"
import { formatUGX } from "@/lib/format"
import { normalizeUgPhone, ugNetwork } from "@/lib/phone"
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
    await confirmOrderLater(token)
    return { error: null }
  } catch (error) {
    console.error("pay_order_test failed", error)
    return { error: "We couldn't reach the server. Check your connection and try again." }
  }
}

/**
 * Charges the buyer's mobile money from our own payment screen.
 * `phone` is optional: without it the number on the order pays.
 * Returns { redirect } (Flutterwave asks for a code on its page), { txRef } (approve
 * the prompt on the phone; poll checkPayment), or { error }.
 */
export async function startPayment(token, phoneInput) {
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

    const phone = phoneInput ? normalizeUgPhone(phoneInput) : order.buyer_phone
    if (!phone) return { error: "Enter an MTN or Airtel number, like 0772 123 456.", field: "phone" }
    const network = ugNetwork(phone)
    if (!network) return { error: "That number isn't on MTN or Airtel. Pay from an MTN or Airtel number.", field: "phone" }

    const h = await headers()
    const host = h.get("x-forwarded-host") ?? h.get("host")
    const proto = h.get("x-forwarded-proto") ?? (host?.startsWith("127.0.0.1") || host?.startsWith("localhost") ? "http" : "https")
    const txRef = newTxRef(token)

    const res = await chargeMobileMoney({
      txRef,
      amount: order.total_ugx,
      phone,
      network,
      name: order.buyer_name,
      redirectUrl: `${proto}://${host}/o/${token}/paid`,
    })
    if (res.error) {
      if (/amount should be/i.test(res.message)) {
        return { error: `This payment is over the mobile money limit. Cancel this order and buy the tickets in smaller orders.` }
      }
      return { error: "We couldn't start the payment. Check the number and try again." }
    }
    if (res.redirect) return { redirect: res.redirect }
    return { txRef, network }
  } catch (error) {
    console.error("startPayment failed", error)
    return { error: "We couldn't reach the payment service. Check your connection and try again." }
  }
}

/** While the buyer approves the prompt: { status: "paid" | "failed" | "pending" }. */
export async function checkPayment(token, txRef) {
  if (typeof token !== "string" || !TOKEN.test(token) || tokenFromTxRef(txRef) !== token) return { status: "failed" }
  try {
    const res = await settleByReference(txRef, token)
    if (res.status === "paid" || res.status === "refund_due") return { status: "paid" }
    if (res.status === "failed") return { status: "failed" }
    return { status: "pending" }
  } catch {
    return { status: "pending" }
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
