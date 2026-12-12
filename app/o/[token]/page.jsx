import { notFound } from "next/navigation"

import { PublicFooter, PublicHeader } from "@/components/event/public-shell"
import { OrderView } from "@/components/checkout/order-view"
import { getOrderByToken, isOrderOrganizer } from "@/lib/events"
import { flutterwaveEnabled, flutterwaveLive } from "@/lib/flutterwave"

export const dynamic = "force-dynamic"

export async function generateMetadata({ params }) {
  const { token } = await params
  const { order } = await getOrderByToken(token)
  return {
    title: order ? `Your tickets: ${order.event_name}` : "Order not found",
    robots: { index: false, follow: false },
    referrer: "no-referrer",
    manifest: `/o/${token}/manifest.webmanifest`,
  }
}

const PAYMENT_NOTES = new Set(["cancelled", "failed", "pending"])

export default async function OrderPage({ params, searchParams }) {
  const { token } = await params
  const { payment } = await searchParams
  const { order, error } = await getOrderByToken(token)
  if (error) {
    console.error("getOrderByToken failed", error)
    throw new Error("Could not load order")
  }
  if (!order) notFound()
  // Mobile money through Flutterwave when it's set up; otherwise the organizer's test button.
  let payWith = null
  if (order.status === "pending") {
    if (flutterwaveEnabled()) payWith = flutterwaveLive() ? "mobile_money" : "mobile_money_test"
    else if (await isOrderOrganizer(token)) payWith = "test"
  }

  return (
    <div className="flex min-h-dvh flex-col bg-ink-950 text-ink-50">
      <PublicHeader />
      <main id="main" className="mx-auto w-full max-w-[1120px] flex-1 px-5 py-10 md:px-8 md:py-14">
        <OrderView token={token} order={order} payWith={payWith} paymentNote={PAYMENT_NOTES.has(payment) ? payment : null} />
      </main>
      <PublicFooter />
    </div>
  )
}
