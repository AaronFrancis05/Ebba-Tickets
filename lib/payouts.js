import "server-only"

import { auth } from "@clerk/nextjs/server"

import { flutterwaveEnabled, flutterwaveLive, settleTransfer } from "@/lib/flutterwave"
import { createSupabaseClient } from "@/utils/supabase"

export const FEE_RATE = 0.05
export const MIN_PAYOUT = 1000

/**
 * Everything the payouts page needs, for the mode the server's Flutterwave key is in.
 * Payouts still sending are checked with Flutterwave first, in case a webhook was missed.
 * Returns { account, balance, payouts, live, enabled, error }.
 */
export async function getPayouts() {
  const live = flutterwaveLive()
  const enabled = flutterwaveEnabled()
  try {
    const { userId } = await auth()
    if (!userId) return { error: "signed_out" }
    const supabase = createSupabaseClient()

    if (enabled) {
      const { data: sending } = await supabase
        .from("payouts")
        .select("transfer_id, created_at")
        .eq("status", "processing")
        .eq("live", live)
        .not("transfer_id", "is", null)
      for (const p of sending ?? []) {
        if (Date.now() - new Date(p.created_at).getTime() > 60000) await settleTransfer(p.transfer_id).catch(() => null)
      }
    }

    const [account, balance, payouts] = await Promise.all([
      supabase.from("payout_accounts").select("name, phone, network").maybeSingle(),
      supabase.rpc("payout_balance", { p_live: live }),
      supabase
        .from("payouts")
        .select("id, amount_ugx, status, name, phone, network, transfer_id, message, created_at, completed_at")
        .eq("live", live)
        .order("created_at", { ascending: false })
        .limit(50),
    ])
    const error = account.error ?? balance.error ?? payouts.error
    if (error) return { error }
    return { account: account.data, balance: balance.data, payouts: payouts.data, live, enabled, error: null }
  } catch (error) {
    return { error }
  }
}

