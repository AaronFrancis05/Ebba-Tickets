import "server-only"

import { createPublicSupabaseClient } from "@/utils/supabase"

// Flutterwave hosted checkout (v3) for mobile money in Uganda.
// The server opens a checkout link, Flutterwave sends the buyer back (and calls the
// webhook), and the server verifies the transaction with Flutterwave before it records it.

const API = "https://api.flutterwave.com/v3"
const TOKEN = /^[0-9a-f]{32}$/

/** True when a Flutterwave secret key and the database secret are both set. */
export function flutterwaveEnabled() {
  return Boolean(process.env.FLW_SECRET_KEY && process.env.PAYMENTS_DB_SECRET)
}

/** Test keys (FLWSECK_TEST-…) take sandbox payments: those never count as revenue. */
export function flutterwaveLive() {
  return Boolean(process.env.FLW_SECRET_KEY) && !process.env.FLW_SECRET_KEY.startsWith("FLWSECK_TEST")
}

async function call(path, init = {}) {
  const res = await fetch(`${API}${path}`, {
    ...init,
    headers: {
      Authorization: `Bearer ${process.env.FLW_SECRET_KEY}`,
      "Content-Type": "application/json",
      ...init.headers,
    },
    cache: "no-store",
    signal: AbortSignal.timeout(15000),
  })
  const body = await res.json().catch(() => null)
  return { ok: res.ok && body?.status === "success", status: res.status, body }
}

/** One reference per attempt: the order token, then a short random suffix. */
export function newTxRef(token) {
  return `${token}-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`
}

/** The order token a tx_ref belongs to, or null. */
export function tokenFromTxRef(txRef) {
  const token = typeof txRef === "string" ? txRef.split("-")[0] : ""
  return TOKEN.test(token) ? token : null
}

/** Opens a hosted checkout. Returns { link } or { error }. */
export async function createCheckout({ txRef, amount, phone, name, redirectUrl, minutes, title, description }) {
  const digits = phone.replace(/\D/g, "")
  const { ok, body } = await call("/payments", {
    method: "POST",
    body: JSON.stringify({
      tx_ref: txRef,
      amount,
      currency: "UGX",
      redirect_url: redirectUrl,
      payment_options: "mobilemoneyuganda",
      session_duration: Math.max(1, Math.min(minutes, 1440)),
      max_retry_attempt: 3,
      // Flutterwave requires an email; buyers only give a phone number.
      customer: { email: `buyer-${digits}@example.com`, name, phonenumber: digits },
      customizations: { title, description },
      meta: { order_token: tokenFromTxRef(txRef) },
    }),
  })
  if (!ok || !body?.data?.link) {
    console.error("Flutterwave checkout failed", body?.message ?? body)
    return { error: "checkout_failed" }
  }
  return { link: body.data.link }
}

/** Asks Flutterwave about a transaction. Returns the transaction or null. */
export async function verifyTransaction(id) {
  if (!/^\d{1,20}$/.test(String(id))) return null
  const { ok, body } = await call(`/transactions/${id}/verify`)
  return ok ? body.data : null
}

/**
 * Verifies a Flutterwave transaction and records it on its order.
 * Returns { status: "paid" | "refund_due" | "failed" | "pending", token } or { error }.
 */
export async function settleTransaction(id, expectedToken) {
  const tx = await verifyTransaction(id)
  if (!tx) return { error: "not_verified" }
  const token = tokenFromTxRef(tx.tx_ref)
  if (!token || (expectedToken && token !== expectedToken)) return { error: "wrong_order" }
  if (tx.status === "failed") return { status: "failed", token }
  if (tx.status !== "successful") return { status: "pending", token }

  const { data, error } = await createPublicSupabaseClient().rpc("record_payment", {
    p_token: token,
    p_tx_id: String(tx.id),
    p_amount: Math.floor(Number(tx.amount)),
    p_currency: tx.currency,
    p_live: flutterwaveLive(),
    p_secret: process.env.PAYMENTS_DB_SECRET,
  })
  if (error || data?.error) {
    console.error("record_payment failed", error ?? data.error, { tx: tx.id })
    return { error: data?.error ?? "record_failed", token }
  }
  return { status: data.status, token }
}

/** The pending order the server opens a checkout for. Returns { order } or { error }. */
export async function getOrderForPayment(token) {
  const { data, error } = await createPublicSupabaseClient().rpc("get_order_for_payment", {
    p_token: token,
    p_secret: process.env.PAYMENTS_DB_SECRET,
  })
  if (error || data?.error) {
    console.error("get_order_for_payment failed", error ?? data.error)
    return { error: "lookup_failed" }
  }
  return { order: data }
}
