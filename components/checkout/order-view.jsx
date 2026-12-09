"use client"

import { useEffect, useState, useTransition } from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { ArrowLeft, CalendarPlus, CircleCheck, MapPin, MessageCircle, Ticket } from "lucide-react"

import { Button } from "@/components/ui/button"
import { cancelOrder, payOrderTest } from "@/app/o/actions"
import { formatEventDay, formatEventTime, formatUGX } from "@/lib/format"

const ICON = { strokeWidth: 1.75, "aria-hidden": true }

function shareHref(eventName, url) {
  return `https://wa.me/?text=${encodeURIComponent(`Here's your ticket for ${eventName}: ${url}\nOpen it at the gate. The QR code changes every 30 seconds, so a screenshot won't work.`)}`
}

function Summary({ order }) {
  return (
    <div className="overflow-hidden rounded-lg bg-ink-900 ring-1 ring-ink-800">
      <ul className="divide-y divide-ink-800 px-5">
        {order.items.map((i) => (
          <li key={i.name} className="flex items-baseline justify-between gap-4 py-3 text-ui">
            <span className="min-w-0 [overflow-wrap:anywhere]"><span className="font-mono tabular">{i.quantity} ×</span> {i.name}</span>
            <span className="shrink-0 font-mono tabular">{i.unit_price_ugx === 0 ? "Free" : formatUGX(i.quantity * i.unit_price_ugx)}</span>
          </li>
        ))}
      </ul>
      <div className="flex items-baseline justify-between gap-4 border-t border-ink-800 bg-ink-950/40 px-5 py-4">
        <span className="text-ui text-ink-300">Total</span>
        <span className="font-mono text-h3 font-medium tabular">{order.total_ugx === 0 ? "Free" : formatUGX(order.total_ugx)}</span>
      </div>
    </div>
  )
}

function EventLine({ order }) {
  return (
    <ul className="mt-4 space-y-1.5 text-ui text-ink-300">
      <li>{formatEventDay(order.starts_at)}, {formatEventTime(order.starts_at)}</li>
      <li className="flex gap-1.5"><MapPin {...ICON} className="mt-0.5 size-4 shrink-0" /><span className="[overflow-wrap:anywhere]">{order.venue}</span></li>
    </ul>
  )
}

function useCountdown(order) {
  const router = useRouter()
  const [left, setLeft] = useState(null)
  useEffect(() => {
    if (order.status !== "pending") return
    const offset = new Date(order.server_now).getTime() - Date.now()
    const end = new Date(order.expires_at).getTime()
    const tick = () => {
      const ms = end - (Date.now() + offset)
      setLeft(Math.max(0, ms))
      if (ms <= 0) router.refresh()
    }
    tick()
    const id = setInterval(tick, 1000)
    return () => clearInterval(id)
  }, [order, router])
  return left
}

function Pending({ token, order, canTestPay }) {
  const router = useRouter()
  const left = useCountdown(order)
  const [error, setError] = useState(null)
  const [paying, startPay] = useTransition()
  const [cancelling, startCancel] = useTransition()
  const mm = left == null ? "15" : String(Math.floor(left / 60000))
  const ss = left == null ? "00" : String(Math.floor((left % 60000) / 1000)).padStart(2, "0")

  const run = (start, action) =>
    start(async () => {
      setError(null)
      try {
        const res = await action(token)
        if (res?.error) setError(res.error)
        router.refresh()
      } catch {
        setError("We couldn't reach the server. Check your connection and try again.")
      }
    })

  return (
    <div className="grid gap-10 lg:grid-cols-[minmax(0,1fr)_380px] lg:gap-14">
      <div className="min-w-0">
        <h1 className="poster text-[44px] leading-[0.95] md:text-[56px]">Pay to get your tickets</h1>
        <p className="mt-3 text-body text-ink-300 [overflow-wrap:anywhere]">{order.event_name}</p>
        <EventLine order={order} />

        <p className="mt-8 text-ui text-ink-300">Your tickets are held for</p>
        <p className="mt-1 font-mono text-[44px] font-medium leading-none tabular" aria-live="off">{mm}:{ss}</p>
        <p className="mt-2 text-caption text-ink-300">After that they go back on sale.</p>

        {canTestPay ? (
          <>
            <p className="mt-8 max-w-[60ch] rounded-sm border border-signal/60 px-4 py-3 text-ui">
              <span className="font-semibold">Test mode.</span> No money is charged. In real checkout this is where the
              buyer approves the payment on their phone.
            </p>
            <Button variant="signal" size="lg" className="mt-4 w-full max-w-[480px]" disabled={paying || cancelling} onClick={() => run(startPay, payOrderTest)}>
              {paying ? "Paying…" : `Pay ${formatUGX(order.total_ugx)} (test)`}
            </Button>
          </>
        ) : (
          <p className="mt-8 max-w-[60ch] rounded-sm border border-ink-700 px-4 py-3 text-ui text-ink-300">
            Paying with MTN or Airtel mobile money opens soon. You can cancel this order to release the tickets.
          </p>
        )}
        {error && <p role="alert" className="mt-4 text-ui">{error}</p>}
        <Button variant="outline-night" className="mt-3 w-full max-w-[480px]" disabled={paying || cancelling} onClick={() => run(startCancel, cancelOrder)}>
          {cancelling ? "Cancelling…" : "Cancel order"}
        </Button>
      </div>
      <aside aria-label="Order summary"><Summary order={order} /></aside>
    </div>
  )
}

function Paid({ order }) {
  const [origin, setOrigin] = useState("")
  useEffect(() => setOrigin(window.location.origin), [])
  const n = order.tickets.length

  return (
    <div className="grid gap-10 lg:grid-cols-[minmax(0,1fr)_380px] lg:gap-14">
      <div className="min-w-0">
        <p className="flex items-center gap-2 text-ui font-semibold">
          <CircleCheck {...ICON} className="size-5 text-signal" />
          {order.payment_provider === "test" ? "Test order: no money was charged" : order.total_ugx === 0 ? "Free tickets confirmed" : "Payment received"}
        </p>
        <h1 className="poster mt-3 text-[44px] leading-[0.95] [overflow-wrap:anywhere] md:text-[56px]">You&apos;re going to {order.event_name}</h1>
        <EventLine order={order} />

        <div className="mt-8 rounded-sm border border-ink-700 px-4 py-3 text-ui text-ink-300">
          <span className="font-semibold text-ink-50">Keep this page.</span> Bookmark it or save the link: it&apos;s how you get
          back to your tickets. {n > 1 && "Each ticket has its own QR code, so send one to each person in your group."}
        </div>

        <h2 className="mt-10 text-h3 font-semibold">{n} {n === 1 ? "ticket" : "tickets"}</h2>
        <ul className="mt-4 divide-y divide-ink-800 overflow-hidden rounded-lg bg-ink-900 ring-1 ring-ink-800">
          {order.tickets.map((t, i) => {
            const url = `${origin}/t/${t.token}`
            return (
              <li key={t.token} className="flex flex-col gap-3 px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
                <div className="min-w-0">
                  <p className="font-medium [overflow-wrap:anywhere]">{t.ticket_type}</p>
                  <p className="text-caption text-ink-300">
                    Ticket {i + 1} of {n} · {t.checked_in_at ? `Checked in at ${formatEventTime(t.checked_in_at)}` : t.holder_name}
                  </p>
                </div>
                <div className="flex shrink-0 gap-2">
                  <Button asChild variant="signal" size="sm">
                    <Link href={`/t/${t.token}`}>
                      <Ticket {...ICON} />
                      Open ticket
                    </Link>
                  </Button>
                  {n > 1 && (
                    <Button asChild variant="outline-night" size="sm">
                      <a href={shareHref(order.event_name, url)} target="_blank" rel="noopener noreferrer" aria-label={`Send ticket ${i + 1} on WhatsApp`}>
                        <MessageCircle {...ICON} />
                        Send
                      </a>
                    </Button>
                  )}
                </div>
              </li>
            )
          })}
        </ul>

        <Button asChild variant="outline-night" className="mt-6">
          <a href={`/e/${order.event_slug}/calendar`} download={`${order.event_slug}.ics`}>
            <CalendarPlus {...ICON} />
            Add to calendar
          </a>
        </Button>
      </div>
      <aside aria-label="Order summary">
        <Summary order={order} />
        <p className="mt-3 px-1 text-caption text-ink-300">
          Order for {order.buyer_name} · {order.buyer_phone}
        </p>
      </aside>
    </div>
  )
}

function Closed({ order }) {
  const expired = order.status === "expired"
  return (
    <div className="max-w-[640px]">
      <h1 className="poster text-[44px] leading-[0.95] md:text-[56px]">{expired ? "Your hold ran out" : "Order cancelled"}</h1>
      <p className="mt-4 max-w-[52ch] text-body text-ink-300">
        {expired
          ? "The order wasn't paid within 15 minutes, so the tickets went back on sale. Nothing was charged."
          : "This order was cancelled and the tickets went back on sale. Nothing was charged."}
      </p>
      <Button asChild variant="signal" className="mt-8">
        <Link href={`/e/${order.event_slug}`}>
          <ArrowLeft {...ICON} />
          Choose tickets again
        </Link>
      </Button>
    </div>
  )
}

/** The buyer's order page: paid tickets, a pending payment, or a closed order. */
export function OrderView({ token, order, canTestPay }) {
  if (order.status === "paid") return <Paid order={order} />
  if (order.status === "pending") return <Pending token={token} order={order} canTestPay={canTestPay} />
  return <Closed order={order} />
}
