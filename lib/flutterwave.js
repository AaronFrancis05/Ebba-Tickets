import "server-only"

import { createPublicSupabaseClient } from "@/utils/supabase"
import { confirmOrderLater } from "@/lib/buyer"

// Flutterwave hosted checkout (v3) for mobile money in Uganda.
// The server opens a checkout link, Flutterwave sends the buyer back (and calls the
// webhook), and the server verifies the transaction with Flutterwave before it records it.

const API = "https://api.flutterwave.com/v3"
const TOKEN = /^[0-9a-f]{32}$/

/**
 * The most one mobile money payment can be, in UGX. Flutterwave refuses bigger
 * amounts ("amount should be between 0 and 50,000" in the sandbox), so orders above
 * it are stopped before the buyer reaches checkout. Set MOBILE_MONEY_MAX_UGX to the
 * limit Flutterwave gives your live account.
 */
export function mobileMoneyMaxUGX() {
  const n = Number(process.env.MOBILE_MONEY_MAX_UGX)
  if (Number.isInteger(n) && n > 0) return n
  return flutterwaveLive() ? 5_000_000 : 50_000
}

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

/**
 * Starts a Uganda mobile money charge on our own payment screen (no hosted checkout).
 * Flutterwave then either sends the buyer a prompt to approve on their phone, or asks
 * for a one-time code on its own page (`redirect`). Returns { redirect } or { error, message }.
 */
export async function chargeMobileMoney({ txRef, amount, phone, network, name, redirectUrl }) {
  const digits = phone.replace(/\D/g, "")
  const { ok, body } = await call("/charges?type=mobile_money_uganda", {
    method: "POST",
    body: JSON.stringify({
      tx_ref: txRef,
      amount,
      currency: "UGX",
      network,
      phone_number: digits,
      fullname: name,
      // Flutterwave requires an email; buyers only give a phone number.
      email: `buyer-${digits}@example.com`,
      redirect_url: redirectUrl,
      meta: { order_token: tokenFromTxRef(txRef) },
    }),
  })
  if (!ok) {
    console.error("Flutterwave charge failed", body?.message ?? body)
    return { error: "charge_failed", message: String(body?.message ?? "") }
  }
  const auth = body?.meta?.authorization
  return { redirect: auth?.mode === "redirect" && typeof auth.redirect === "string" ? auth.redirect : null }
}

/** Finds a charge by its tx_ref and records it if it succeeded. Same result as settleTransaction. */
export async function settleByReference(txRef, expectedToken) {
  if (!tokenFromTxRef(txRef)) return { error: "wrong_order" }
  const { ok, body } = await call(`/transactions/verify_by_reference?tx_ref=${encodeURIComponent(txRef)}`)
  if (!ok || !body?.data?.id) return { status: "pending", token: expectedToken }
  return settleTransaction(body.data.id, expectedToken)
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
  if (data.status === "paid") await confirmOrderLater(token)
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

// Payouts: transfers from the Flutterwave balance to an organizer's MTN or Airtel number.
// The reference is the payout id. With test keys it ends in "_PMCK", which tells
// Flutterwave's sandbox to complete the transfer (about 10 minutes later).

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/

export function payoutReference(payoutId) {
  return flutterwaveLive() ? payoutId : `${payoutId}_PMCK`
}

export function payoutIdFromReference(reference) {
  const m = typeof reference === "string" ? reference.match(UUID) : null
  return m ? m[0] : null
}

/** Starts a transfer. Returns { id, status } or { error, message }. */
export async function createTransfer({ payoutId, amount, phone, network, name }) {
  const { ok, body } = await call("/transfers", {
    method: "POST",
    body: JSON.stringify({
      account_bank: network,
      account_number: phone.replace(/\D/g, ""),
      amount,
      currency: "UGX",
      debit_currency: "UGX",
      beneficiary_name: name,
      narration: "Ebba Tickets payout",
      reference: payoutReference(payoutId),
    }),
  })
  if (!ok || !body?.data?.id) {
    console.error("Flutterwave transfer failed", body?.message ?? body)
    return { error: "transfer_failed", message: body?.message ?? null }
  }
  return { id: String(body.data.id), status: body.data.status }
}

/** "paid" | "failed" | "processing" from a Flutterwave transfer status. */
function payoutStatus(status) {
  if (status === "SUCCESSFUL") return "paid"
  if (status === "FAILED") return "failed"
  return "processing"
}

export async function finishPayout(id, status, transferId, message) {
  const { data, error } = await createPublicSupabaseClient().rpc("finish_payout", {
    p_id: id,
    p_status: status,
    p_transfer_id: transferId,
    p_message: message,
    p_secret: process.env.PAYMENTS_DB_SECRET,
  })
  if (error || data?.error) {
    console.error("finish_payout failed", error ?? data.error)
    return { error: data?.error ?? "record_failed" }
  }
  return { status: data.status }
}

/** Asks Flutterwave how a transfer went and records it. Returns { status } or { error }. */
export async function settleTransfer(transferId) {
  if (!/^\d{1,20}$/.test(String(transferId))) return { error: "not_verified" }
  const { ok, body } = await call(`/transfers/${transferId}`)
  if (!ok || !body?.data) return { error: "not_verified" }
  const payoutId = payoutIdFromReference(body.data.reference)
  if (!payoutId) return { error: "not_ours" }
  const status = payoutStatus(body.data.status)
  return finishPayout(payoutId, status, String(body.data.id), body.data.complete_message || null)
}

/** Automatic transfers need Flutterwave's IP whitelist, which needs fixed server IPs. */
export function payoutsAutomatic() {
  return process.env.PAYOUTS_MODE === "api"
}

/**
 * Reserves the organizer's available balance and, with PAYOUTS_MODE=api, sends it.
 * Otherwise the payout waits as "requested" for the platform to send it by hand.
 * Returns { status: "requested" | "processing" | "paid" | "failed", amount } or { error, available? }.
 */
export async function sendPayout(organizerId) {
  const { data, error } = await createPublicSupabaseClient().rpc("start_payout", {
    p_organizer: organizerId,
    p_live: flutterwaveLive(),
    p_secret: process.env.PAYMENTS_DB_SECRET,
  })
  if (error) {
    console.error("start_payout failed", error)
    return { error: "start_failed" }
  }
  if (data?.error) return data
  if (!payoutsAutomatic()) return { status: "requested", amount: data.amount }

  const transfer = await createTransfer({ payoutId: data.id, ...data })
  if (transfer.error) {
    // Nothing was sent: free the money again.
    await finishPayout(data.id, "failed", null, transfer.message ?? "Flutterwave didn't accept the transfer.")
    return { error: "transfer_failed", message: transfer.message }
  }
  await finishPayout(data.id, payoutStatus(transfer.status), transfer.id, null)
  return { status: payoutStatus(transfer.status), amount: data.amount }
}
