"use server"

import { auth } from "@clerk/nextjs/server"
import { revalidatePath } from "next/cache"

import { flutterwaveEnabled, sendPayout } from "@/lib/flutterwave"
import { formatUGX } from "@/lib/format"
import { MIN_PAYOUT } from "@/lib/payouts"
import { normalizeUgPhone } from "@/lib/phone"
import { createSupabaseClient } from "@/utils/supabase"

/** Saves where payouts go. Returns { errors } or { errors: null }. */
export async function savePayoutAccount({ name, phone, network }) {
  const errors = {}
  const cleanName = String(name ?? "").trim()
  const e164 = normalizeUgPhone(phone)
  if (cleanName.length < 2) errors.name = "Enter the name registered on the mobile money account."
  if (cleanName.length > 100) errors.name = "Use 100 characters or fewer."
  if (!e164) errors.phone = "Enter a Ugandan mobile number, like 0772 123 456."
  if (network !== "MTN" && network !== "AIRTEL") errors.network = "Choose MTN or Airtel."
  if (Object.keys(errors).length) return { errors }

  try {
    const { userId } = await auth()
    if (!userId) return { errors: { form: "Your session ended. Sign in again." } }
    const { error } = await createSupabaseClient()
      .from("payout_accounts")
      .upsert({ organizer_id: userId, name: cleanName, phone: e164, network, updated_at: new Date().toISOString() })
    if (error) {
      console.error("save payout account failed", error)
      return { errors: { form: "We couldn't save your payout number. Try again." } }
    }
    revalidatePath("/payouts")
    return { errors: null }
  } catch (error) {
    console.error("save payout account failed", error)
    return { errors: { form: "We couldn't reach the server. Check your connection and try again." } }
  }
}

/** Sends the whole available balance. Returns { error } or { error: null, amount }. */
export async function requestPayout() {
  if (!flutterwaveEnabled()) return { error: "Payouts aren't switched on yet." }
  try {
    const { userId } = await auth()
    if (!userId) return { error: "Your session ended. Sign in again." }
    const res = await sendPayout(userId)
    revalidatePath("/payouts")
    switch (res.error) {
      case undefined:
        return { error: null, amount: res.amount, requested: res.status === "requested" }
      case "no_account":
        return { error: "Add the mobile money number to pay out to first." }
      case "busy":
        return { error: "A payout is already on its way. You can pay out again once it arrives." }
      case "too_small":
        return { error: `You can pay out once you have at least ${formatUGX(MIN_PAYOUT)} available.` }
      case "transfer_failed":
        return { error: `Flutterwave didn't send the payout${res.message ? `: ${res.message}` : "."} Your balance hasn't changed. Try again later.` }
      default:
        return { error: "We couldn't start the payout. Your balance hasn't changed. Try again." }
    }
  } catch (error) {
    console.error("requestPayout failed", error)
    return { error: "We couldn't reach the server. Check your connection and try again." }
  }
}
