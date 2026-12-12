"use client"

import { useEffect, useState, useTransition } from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { ArrowLeft, CalendarPlus, CircleCheck, Loader, MapPin, MessageCircle, Smartphone, Ticket } from "lucide-react"

import { Button } from "@/components/ui/button"
import { SaveOffline } from "@/components/ticket/save-offline"
import { cancelOrder, checkPayment, payOrderTest, startPayment } from "@/app/o/actions"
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

const NOTES = {
  cancelled: "You left the payment page before paying. Nothing was charged, and your tickets are still held.",
  failed: "The payment didn't go through and nothing was charged. Check your mobile money balance and try again.",
}

/** After the buyer comes back from checkout, keep checking while the provider confirms. */
function useConfirming(note) {
  const router = useRouter()
  const [waiting, setWaiting] = useState(note === "pending")
  useEffect(() => {
    if (note !== "pending") return
    const id = setInterval(() => router.refresh(), 4000)
    const stop = setTimeout(() => {
      clearInterval(id)
      setWaiting(false)
    }, 120000)
    return () => {
      clearInterval(id)
      clearTimeout(stop)
    }
  }, [note, router])
  return waiting
}

const NETWORK_NAME = { MTN: "MTN", AIRTEL: "Airtel" }

/**
 * Our own mobile money step. The buyer pays from the number on the order (or another
 * one), approves the prompt on their phone, and this screen waits for the confirmation.
 * Where Flutterwave needs a one-time code instead, it sends the buyer to its code page.
 */
function MobileMoneyPay({ token, order, test, disabled, onError }) {
  const router = useRouter()
  const [other, setOther] = useState(false)
  const [phone, setPhone] = useState("")
  const [fieldError, setFieldError] = useState(null)
  const [starting, startPay] = useTransition()
  const [waiting, setWaiting] = useState(null) // { txRef, network, since }
  const [slow, setSlow] = useState(false)

  useEffect(() => {
    if (!waiting) return
    let stopped = false
    const poll = async () => {
      if (stopped) return
      const res = await checkPayment(token, waiting.txRef).catch(() => ({ status: "pending" }))
      if (stopped) return
      if (res.status === "paid") {
        router.refresh()
        return
      }
      if (res.status === "failed") {
        setWaiting(null)
        onError("The payment didn't go through and nothing was charged. Check your balance and try again.")
        return
      }
      if (Date.now() - waiting.since > 90000) setSlow(true)
      timer = setTimeout(poll, 4000)
    }
    let timer = setTimeout(poll, 4000)
    return () => {
      stopped = true
      clearTimeout(timer)
    }
  }, [waiting, token, router, onError])

  const pay = () =>
    startPay(async () => {
      onError(null)
      setFieldError(null)
      if (other && !phone.trim()) {
        setFieldError("Enter the number that will pay.")
        return
      }
      try {
        const res = await startPayment(token, other ? phone : null)
        if (res?.redirect) {
          window.location.assign(res.redirect)
          await new Promise(() => {}) // keep the button busy while the page changes
        }
        if (res?.txRef) {
          setSlow(false)
          setWaiting({ txRef: res.txRef, network: res.network, since: Date.now() })
          return
        }
        if (res?.field === "phone") setFieldError(res.error)
        else if (res?.error) onError(res.error)
        router.refresh()
      } catch {
        onError("We couldn't reach the server. Check your connection and try again.")
      }
    })

  if (waiting) {
    return (
      <div role="status" className="mt-8 max-w-[480px] rounded-lg bg-ink-900 p-5 ring-1 ring-ink-800">
        <Smartphone {...ICON} className="size-8 text-signal" />
        <h2 className="mt-4 text-h3 font-semibold">Check your phone</h2>
        <p className="mt-2 text-ui text-ink-300">
          Approve the {formatUGX(order.total_ugx)} request from {NETWORK_NAME[waiting.network] ?? "your network"} with
          your mobile money PIN.
        </p>
        <p className="mt-5 flex items-center gap-2 text-ui">
          <Loader {...ICON} className="size-4 shrink-0 animate-spin motion-reduce:animate-none" />
          Waiting for confirmation. This updates on its own.
        </p>
        {slow && (
          <div className="mt-5 border-t border-ink-800 pt-4">
            <p className="text-ui text-ink-300">No prompt? It can take a minute. If it never came, send it again.</p>
            <Button variant="outline-night" className="mt-3 w-full" onClick={() => setWaiting(null)}>
              Send the request again
            </Button>
          </div>
        )}
      </div>
    )
  }

  return (
    <div className="mt-8 max-w-[480px] rounded-lg bg-ink-900 p-5 ring-1 ring-ink-800">
      <h2 className="text-h3 font-semibold">Pay with mobile money</h2>
      {other ? (
        <div className="mt-4">
          <label htmlFor="pay-phone" className="text-ui font-medium">MTN or Airtel number</label>
          <input
            id="pay-phone"
            type="tel"
            inputMode="tel"
            autoComplete="tel"
            placeholder="0772 123 456"
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            aria-invalid={fieldError ? true : undefined}
            aria-describedby={fieldError ? "pay-phone-error" : undefined}
            className="mt-2 h-12 w-full rounded-md bg-ink-950 px-3 text-body text-ink-50 ring-1 ring-ink-700 placeholder:text-ink-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-signal"
          />
          {fieldError && <p id="pay-phone-error" className="mt-2 text-ui">{fieldError}</p>}
          <button type="button" className="mt-2 text-ui text-ink-300 underline underline-offset-4 hover:text-ink-50" onClick={() => { setOther(false); setFieldError(null) }}>
            Pay from {order.buyer_phone} instead
          </button>
        </div>
      ) : (
        <div className="mt-4 flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
          <p className="text-ui text-ink-300">
            From <span className="font-mono text-ink-50 tabular">{order.buyer_phone}</span>
          </p>
          <button type="button" className="text-ui text-ink-300 underline underline-offset-4 hover:text-ink-50" onClick={() => setOther(true)}>
            Use another number
          </button>
        </div>
      )}
      {fieldError && !other && <p className="mt-2 text-ui">{fieldError}</p>}
      <Button variant="signal" size="lg" className="mt-5 w-full" disabled={disabled || starting} onClick={pay}>
        <Smartphone {...ICON} />
        {starting ? "Sending the request…" : `Pay ${formatUGX(order.total_ugx)}`}
      </Button>
      <p className="mt-3 text-caption text-ink-300">
        You&apos;ll get a request on your phone. Approve it with your mobile money PIN.
      </p>
      {test && (
        <p className="mt-4 rounded-sm border border-signal/60 px-3 py-2 text-caption text-ink-50">
          <span className="font-semibold">Test mode.</span> No money moves. The sandbox asks for a code on a
          Flutterwave page: enter 123456.
        </p>
      )}
    </div>
  )
}

function Pending({ token, order, payWith, paymentNote }) {
  const router = useRouter()
  const left = useCountdown(order)
  const confirming = useConfirming(paymentNote)
  const [error, setError] = useState(null)
  const [paying, startPay] = useTransition()
  const [cancelling, startCancel] = useTransition()
  const mm = left == null ? "15" : String(Math.floor(left / 60000))
  const ss = left == null ? "00" : String(Math.floor((left % 60000) / 1000)).padStart(2, "0")

  const busy = paying || cancelling
  const mobileMoney = payWith === "mobile_money" || payWith === "mobile_money_test"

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

        {confirming && (
          <p role="status" className="mt-8 flex max-w-[60ch] items-start gap-2 rounded-sm border border-ink-700 px-4 py-3 text-ui">
            <Loader {...ICON} className="mt-0.5 size-4 shrink-0 animate-spin motion-reduce:animate-none" />
            <span>Waiting for your mobile money provider to confirm the payment. This page updates on its own.</span>
          </p>
        )}
        {!confirming && NOTES[paymentNote] && (
          <p role="alert" className="mt-8 max-w-[60ch] rounded-sm border border-ink-700 px-4 py-3 text-ui">{NOTES[paymentNote]}</p>
        )}

        {mobileMoney ? (
          <MobileMoneyPay token={token} order={order} test={payWith === "mobile_money_test"} disabled={busy} onError={setError} />
        ) : payWith === "test" ? (
          <>
            <p className="mt-8 max-w-[60ch] rounded-sm border border-signal/60 px-4 py-3 text-ui">
              <span className="font-semibold">Test mode.</span> No money is charged. In real checkout this is where the
              buyer approves the payment on their phone.
            </p>
            <Button variant="signal" size="lg" className="mt-4 w-full max-w-[480px]" disabled={busy} onClick={() => run(startPay, payOrderTest)}>
              {paying ? "Paying…" : `Pay ${formatUGX(order.total_ugx)} (test)`}
            </Button>
          </>
        ) : (
          <p className="mt-8 max-w-[60ch] rounded-sm border border-ink-700 px-4 py-3 text-ui text-ink-300">
            Paying with MTN or Airtel mobile money opens soon. You can cancel this order to release the tickets.
          </p>
        )}
        {error && <p role="alert" className="mt-4 text-ui">{error}</p>}
        <Button variant="outline-night" className="mt-3 w-full max-w-[480px]" disabled={busy} onClick={() => run(startCancel, cancelOrder)}>
          {cancelling ? "Cancelling…" : "Cancel order"}
        </Button>
      </div>
      <aside aria-label="Order summary"><Summary order={order} /></aside>
    </div>
  )
}

function Paid({ token, order }) {
  const [origin, setOrigin] = useState("")
  useEffect(() => setOrigin(window.location.origin), [])
  const n = order.tickets.length

  return (
    <div className="grid gap-10 lg:grid-cols-[minmax(0,1fr)_380px] lg:gap-14">
      <div className="min-w-0">
        <p className="flex items-center gap-2 text-ui font-semibold">
          <CircleCheck {...ICON} className="size-5 text-signal" />
          {order.payment_provider === "test" ? "Test order: no real money was charged" : order.total_ugx === 0 ? "Free tickets confirmed" : "Payment received"}
        </p>
        <h1 className="poster mt-3 text-[44px] leading-[0.95] [overflow-wrap:anywhere] md:text-[56px]">You&apos;re going to {order.event_name}</h1>
        <EventLine order={order} />

        {order.refund_due && (
          <p className="mt-8 rounded-sm border border-signal/60 px-4 py-3 text-ui">
            <span className="font-semibold">You paid twice for this order.</span> The organizer will refund the extra
            payment to your mobile money account.
          </p>
        )}

        <div className="mt-8 rounded-sm border border-ink-700 px-4 py-3 text-ui text-ink-300">
          <span className="font-semibold text-ink-50">Keep this page.</span>{" "}
          {order.confirmation_sent ? (
            <>We emailed the link to <span className="font-semibold text-ink-50 [overflow-wrap:anywhere]">{order.buyer_email}</span>. </>
          ) : (
            "Bookmark it or save the link. "
          )}
          {order.buyer_email && (
            <>
              Lost it? <Link href="/tickets" className="font-semibold text-ink-50 underline underline-offset-4">My tickets</Link> finds it
              with your email.{" "}
            </>
          )}
          {n > 1 && "Each ticket has its own QR code, so send one to each person in your group."}
        </div>

        <div className="mt-4 max-w-[480px]">
          <SaveOffline paths={[`/o/${token}`, ...order.tickets.map((t) => `/t/${t.token}`)]} what={n === 1 ? "ticket" : "order and its tickets"} />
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
  if (order.refund_due) {
    return (
      <div className="max-w-[640px]">
        <h1 className="poster text-[44px] leading-[0.95] md:text-[56px]">Your payment came too late</h1>
        <p className="mt-4 max-w-[52ch] text-body text-ink-300">
          We received {formatUGX(order.total_ugx)} after your hold ran out, and the tickets had already sold. The
          organizer will refund it to your mobile money account. Keep this page as your receipt.
        </p>
        <Button asChild variant="outline-night" className="mt-8">
          <Link href={`/e/${order.event_slug}`}>
            <ArrowLeft {...ICON} />
            Back to the event
          </Link>
        </Button>
      </div>
    )
  }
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
export function OrderView({ token, order, payWith, paymentNote }) {
  if (order.status === "paid") return <Paid token={token} order={order} />
  if (order.status === "pending") return <Pending token={token} order={order} payWith={payWith} paymentNote={paymentNote} />
  return <Closed order={order} />
}
