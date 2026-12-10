"use server"

import { revalidatePath } from "next/cache"

import { isAdmin } from "@/lib/admin"
import { finishPayout } from "@/lib/flutterwave"

/** Admin: record that a requested payout was sent (or couldn't be). Returns { error }. */
export async function markPayout(id, status, note) {
  if (!(await isAdmin())) return { error: "Only Ebba Tickets admins can do this." }
  if (!/^[0-9a-f-]{36}$/.test(String(id)) || !["paid", "failed"].includes(status)) return { error: "That payout doesn't exist." }
  const clean = String(note ?? "").trim().slice(0, 200) || null
  try {
    const res = await finishPayout(id, status, status === "paid" ? clean : null, status === "failed" ? clean : null)
    revalidatePath("/admin/payouts")
    revalidatePath("/payouts")
    if (res.error) return { error: "We couldn't save that. Try again." }
    return { error: null }
  } catch {
    return { error: "We couldn't reach the server. Try again." }
  }
}
