import { notFound } from "next/navigation"

import { PublicFooter, PublicHeader } from "@/components/event/public-shell"
import { OrderView } from "@/components/checkout/order-view"
import { getOrderByToken, isOrderOrganizer } from "@/lib/events"

export const dynamic = "force-dynamic"

export async function generateMetadata({ params }) {
  const { token } = await params
  const { order } = await getOrderByToken(token)
  return {
    title: order ? `Your tickets: ${order.event_name}` : "Order not found",
    robots: { index: false, follow: false },
    referrer: "no-referrer",
  }
}

export default async function OrderPage({ params }) {
  const { token } = await params
  const { order, error } = await getOrderByToken(token)
  if (error) {
    console.error("getOrderByToken failed", error)
    throw new Error("Could not load order")
  }
  if (!order) notFound()
  const canTestPay = order.status === "pending" ? await isOrderOrganizer(token) : false

  return (
    <div className="flex min-h-dvh flex-col bg-ink-950 text-ink-50">
      <PublicHeader />
      <main id="main" className="mx-auto w-full max-w-[1120px] flex-1 px-5 py-10 md:px-8 md:py-14">
        <OrderView token={token} order={order} canTestPay={canTestPay} />
      </main>
      <PublicFooter />
    </div>
  )
}
