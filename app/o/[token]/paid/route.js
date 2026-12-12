import { NextResponse } from "next/server"

import { settleByReference, settleTransaction, tokenFromTxRef } from "@/lib/flutterwave"

export const dynamic = "force-dynamic"

const TOKEN = /^[0-9a-f]{32}$/

// Flutterwave sends the buyer here after checkout with ?status=&tx_ref=&transaction_id=.
// The query string can't be trusted, so the transaction is verified with Flutterwave
// before the order is marked paid. The webhook records the same payment if this fails.
export async function GET(request, { params }) {
  const { token } = await params
  if (!TOKEN.test(token)) return NextResponse.redirect(new URL("/", request.url), 303)

  const q = request.nextUrl.searchParams
  const back = (payment) => {
    const url = new URL(`/o/${token}`, request.url)
    if (payment) url.searchParams.set("payment", payment)
    return NextResponse.redirect(url, 303)
  }

  if (tokenFromTxRef(q.get("tx_ref")) !== token) return back("failed")
  const status = q.get("status")
  if (status === "cancelled") return back("cancelled")

  const id = q.get("transaction_id")

  try {
    // After the one-time code page Flutterwave may only send tx_ref back, so look it up.
    const result = id ? await settleTransaction(id, token) : await settleByReference(q.get("tx_ref"), token)
    if (result.status === "paid") return back(null)
    if (result.status === "refund_due") return back(null)
    if (result.status === "failed" || result.error === "wrong_order") return back("failed")
    if (status === "failed") return back("failed")
    return back("pending") // not confirmed yet: the page keeps checking, the webhook records it
  } catch (error) {
    console.error("Payment return failed", error)
    return back("pending")
  }
}
