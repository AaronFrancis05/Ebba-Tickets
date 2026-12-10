import { timingSafeEqual } from "node:crypto"
import { NextResponse } from "next/server"

import { settleTransaction, settleTransfer } from "@/lib/flutterwave"

export const dynamic = "force-dynamic"

function sameSecret(a, b) {
  // Values pasted into dashboards often pick up a stray space or line break.
  const x = Buffer.from((a ?? "").trim())
  const y = Buffer.from((b ?? "").trim())
  if (!x.length || !y.length) return false
  return x.length === y.length && timingSafeEqual(x, y)
}

// Flutterwave calls this when a payment completes, even if the buyer closed the page.
// The verif-hash header must match the secret hash set in the Flutterwave dashboard,
// and the payment is verified with Flutterwave again before it's recorded.
export async function POST(request) {
  if (!sameSecret(request.headers.get("verif-hash"), process.env.FLW_WEBHOOK_HASH)) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 })
  }

  const payload = await request.json().catch(() => null)
  const event = payload?.event ?? payload?.["event.type"]
  const id = payload?.data?.id
  const isTransfer = event === "transfer.completed" || payload?.["event.type"] === "Transfer"
  const isCharge = event === "charge.completed" || event === "CHARGE_COMPLETED" || (!event && !isTransfer)
  if (!id || (!isTransfer && !isCharge)) {
    return NextResponse.json({ ok: true, ignored: true })
  }

  try {
    const result = isTransfer ? await settleTransfer(id) : await settleTransaction(id)
    if (["not_verified", "record_failed", "not_allowed"].includes(result.error)) {
      // Ask Flutterwave to retry later.
      return NextResponse.json({ error: result.error }, { status: 500 })
    }
    return NextResponse.json({ ok: true, status: result.status ?? result.error })
  } catch (error) {
    console.error("Flutterwave webhook failed", error)
    return NextResponse.json({ error: "failed" }, { status: 500 })
  }
}
