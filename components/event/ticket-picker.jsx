"use client"

import { useMemo, useState } from "react"
import { useRouter } from "next/navigation"
import { Minus, Plus } from "lucide-react"

import { Button } from "@/components/ui/button"
import { formatUGX } from "@/lib/format"
import { cn } from "@/lib/utils"

const ICON = { strokeWidth: 2, "aria-hidden": true }
const MAX_PER_TYPE = 10

function priceLabel(n) {
  return n === 0 ? "Free" : formatUGX(n)
}

/** Remaining-stock hint shown under a ticket type, or null when there's plenty. */
function stockHint(t) {
  const left = t.quantity - t.sold
  if (left <= 0) return "Sold out"
  if (left <= Math.max(5, Math.ceil(t.quantity * 0.1))) return `Only ${left} left`
  return null
}

/**
 * Guests choose how many of each ticket type they want, then continue to checkout.
 * Each type is capped at 10 per order and at what's left.
 * Free tickets work for everyone. Paid tickets need mobile money checkout to be open
 * (`paidOpen`); until then only the organizer can try them, in test mode (`canTestPay`).
 */
export function TicketPicker({ slug, ticketTypes, ended, canTestPay = false, paidOpen = false, maxPayment = Infinity }) {
  const router = useRouter()
  const [qty, setQty] = useState({})
  const [going, setGoing] = useState(false)

  const { count, total } = useMemo(() => {
    let count = 0
    let total = 0
    for (const t of ticketTypes) {
      const n = qty[t.id] ?? 0
      count += n
      total += n * t.price_ugx
    }
    return { count, total }
  }, [qty, ticketTypes])

  const soldOut = ticketTypes.every((t) => t.quantity - t.sold <= 0)
  const hasFree = ticketTypes.some((t) => t.price_ugx === 0 && t.quantity - t.sold > 0)
  const paidBlocked = total > 0 && !canTestPay && !paidOpen
  const overLimit = !paidBlocked && total > maxPayment

  function checkout() {
    const t = ticketTypes.filter((tt) => qty[tt.id]).map((tt) => `${tt.id}.${qty[tt.id]}`).join(",")
    setGoing(true)
    router.push(`/e/${slug}/checkout?t=${t}`)
  }

  const label =
    count === 0 ? "Choose your tickets"
    : going ? "Opening checkout…"
    : paidBlocked ? "Paid tickets on sale soon"
    : overLimit ? "Over the payment limit"
    : total === 0 ? `Get ${count === 1 ? "free ticket" : "free tickets"}`
    : canTestPay ? "Continue (test mode)"
    : "Continue"

  function step(t, delta) {
    const max = Math.min(MAX_PER_TYPE, t.quantity - t.sold)
    setQty((q) => ({ ...q, [t.id]: Math.max(0, Math.min(max, (q[t.id] ?? 0) + delta)) }))
  }

  return (
    <section
      aria-labelledby="tickets-heading"
      className="overflow-hidden rounded-lg bg-ink-900 ring-1 ring-ink-800"
    >
      <div className="flex items-baseline justify-between gap-4 px-5 pt-5">
        <h2 id="tickets-heading" className="poster text-[30px] leading-none">
          Tickets
        </h2>
        {(ended || soldOut) && (
          <span className="rounded-sm bg-ink-800 px-2 py-0.5 text-caption font-medium text-ink-50">
            {ended ? "Event ended" : "Sold out"}
          </span>
        )}
      </div>

      <ul className="mt-3 divide-y divide-ink-800 px-5">
        {ticketTypes.map((t) => {
          const n = qty[t.id] ?? 0
          const left = t.quantity - t.sold
          const max = Math.min(MAX_PER_TYPE, left)
          const hint = ended ? null : stockHint(t)
          const unavailable = ended || left <= 0
          return (
            <li key={t.id} className="flex items-center justify-between gap-4 py-4">
              <div className="min-w-0">
                <p className={cn("font-medium [overflow-wrap:anywhere]", unavailable ? "text-ink-300" : "text-ink-50")}>
                  {t.name}
                </p>
                <p className="mt-0.5 font-mono text-ui text-ink-300 tabular">{priceLabel(t.price_ugx)}</p>
                {hint && (
                  <p className={cn("mt-1 text-caption font-medium", left <= 0 ? "text-ink-300" : "text-ink-50")}>
                    {left > 0 && <span aria-hidden="true" className="mr-1.5 inline-block size-2 bg-signal align-middle" />}
                    {hint}
                  </p>
                )}
              </div>

              {!unavailable && (
                <div className="flex shrink-0 items-center gap-1" role="group" aria-label={`${t.name} tickets`}>
                  <button
                    type="button"
                    onClick={() => step(t, -1)}
                    disabled={n === 0}
                    aria-label={`Remove one ${t.name} ticket`}
                    className="flex size-11 items-center justify-center rounded-sm text-ink-50 ring-1 ring-ink-700 transition-colors hover:bg-ink-800 disabled:text-ink-300 disabled:opacity-40 disabled:hover:bg-transparent"
                  >
                    <Minus {...ICON} className="size-4" />
                  </button>
                  <output
                    aria-live="polite"
                    aria-label={`${n} ${t.name} selected`}
                    className="w-9 text-center font-mono text-h3 font-medium tabular"
                  >
                    {n}
                  </output>
                  <button
                    type="button"
                    onClick={() => step(t, 1)}
                    disabled={n >= max}
                    aria-label={`Add one ${t.name} ticket`}
                    className="flex size-11 items-center justify-center rounded-sm bg-ink-50 text-ink-950 transition-colors hover:bg-signal hover:text-on-signal disabled:opacity-40 disabled:hover:bg-ink-50 disabled:hover:text-ink-950"
                  >
                    <Plus {...ICON} className="size-4" />
                  </button>
                </div>
              )}
            </li>
          )
        })}
      </ul>

      {!ended && !soldOut && (
        <div className="border-t border-ink-800 bg-ink-950/40 px-5 py-5">
          <div className="flex items-baseline justify-between gap-4" aria-live="polite">
            <span className="text-ui text-ink-300">
              {count === 0 ? "No tickets chosen" : `${count} ticket${count === 1 ? "" : "s"}`}
            </span>
            <span className="font-mono text-h3 font-medium tabular">{formatUGX(total)}</span>
          </div>
          <Button
            variant="signal"
            size="lg"
            className="mt-4 w-full disabled:bg-ink-800 disabled:text-ink-300 disabled:opacity-100"
            disabled={count === 0 || paidBlocked || overLimit || going}
            onClick={checkout}
          >
            {label}
          </Button>
          <p className="mt-3 text-caption text-ink-300">
            {paidBlocked
              ? hasFree
                ? "Paying with mobile money opens soon. Free tickets are available now."
                : "Paying with MTN or Airtel mobile money opens soon."
              : overLimit
                ? `One mobile money payment can be up to ${formatUGX(maxPayment)}. Choose fewer tickets, then buy the rest in a second order.`
              : count > 0 && total > 0 && canTestPay
                ? "You organize this event, so you can try paid checkout in test mode. No money is charged."
                : count > 0 && total > 0
                  ? "You'll pay with MTN or Airtel mobile money on the next step."
                : `Up to ${MAX_PER_TYPE} of each ticket type per order.`}
          </p>
        </div>
      )}
    </section>
  )
}
