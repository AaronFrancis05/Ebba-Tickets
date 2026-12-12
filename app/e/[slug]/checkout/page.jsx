import Link from "next/link"
import { notFound } from "next/navigation"
import { ArrowLeft, CalendarDays, MapPin } from "lucide-react"

import { Button } from "@/components/ui/button"
import { CheckoutForm } from "@/components/checkout/checkout-form"
import { PublicFooter, PublicHeader } from "@/components/event/public-shell"
import { getPublicEvent, isEventOrganizer, paidCheckoutOpen } from "@/lib/events"
import { mobileMoneyMaxUGX } from "@/lib/flutterwave"
import { formatEventDay, formatEventTime, formatUGX, isPast } from "@/lib/format"

export const dynamic = "force-dynamic"

const ICON = { strokeWidth: 1.75, "aria-hidden": true }

export async function generateMetadata({ params }) {
  const { slug } = await params
  const { event } = await getPublicEvent(slug)
  return { title: event ? `Checkout: ${event.name}` : "Checkout", robots: { index: false, follow: false } }
}

/** "?t=<ticket type id>.<qty>,..." → [{ type, quantity }] for this event's ticket types. */
function parseChoice(param, ticketTypes) {
  const byId = new Map(ticketTypes.map((t) => [t.id, t]))
  const lines = []
  for (const part of String(param ?? "").split(",").slice(0, 20)) {
    const [id, n] = part.split(".")
    const type = byId.get(id)
    const quantity = Number(n)
    if (!type || !Number.isInteger(quantity) || quantity < 1 || quantity > 10) continue
    if (lines.some((l) => l.type.id === id)) continue
    lines.push({ type, quantity })
  }
  return lines
}

function Notice({ title, children, slug }) {
  return (
    <div className="mx-auto w-full max-w-[640px]">
      <h1 className="poster text-[44px] leading-[0.95] md:text-[56px]">{title}</h1>
      <p className="mt-4 max-w-[52ch] text-body text-ink-300">{children}</p>
      <Button asChild variant="outline-night" className="mt-8">
        <Link href={`/e/${slug}`}>
          <ArrowLeft {...ICON} />
          Back to the event
        </Link>
      </Button>
    </div>
  )
}

export default async function CheckoutPage({ params, searchParams }) {
  const { slug } = await params
  const { t } = await searchParams
  const { event, error } = await getPublicEvent(slug)
  if (error) {
    console.error("getPublicEvent failed", error)
    throw new Error("Could not load event")
  }
  if (!event) notFound()

  const lines = parseChoice(t, event.ticket_types)
  const total = lines.reduce((n, l) => n + l.quantity * l.type.price_ugx, 0)
  const count = lines.reduce((n, l) => n + l.quantity, 0)
  const [organizer, paidOpen] = total > 0 ? await Promise.all([isEventOrganizer(event.id), paidCheckoutOpen()]) : [false, false]

  let notice = null
  if (isPast(event.starts_at)) {
    notice = { title: "Ticket sales have closed", text: "This event has already started, so tickets aren't on sale any more." }
  } else if (lines.length === 0) {
    notice = { title: "Choose your tickets first", text: "Your ticket choice didn't come through. Go back to the event and choose again." }
  } else if (total > mobileMoneyMaxUGX()) {
    notice = {
      title: "That's over the mobile money limit",
      text: `One mobile money payment can be up to ${formatUGX(mobileMoneyMaxUGX())}, and these tickets come to ${formatUGX(total)}. Go back and choose fewer tickets, then buy the rest in a second order.`,
    }
  } else if (total > 0 && !organizer && !paidOpen) {
    notice = {
      title: "Paid tickets on sale soon",
      text: "Paying with MTN or Airtel mobile money opens soon. Free tickets for this event, if there are any, are available now.",
    }
  }

  return (
    <div className="flex min-h-dvh flex-col bg-ink-950 text-ink-50">
      <PublicHeader />
      <main id="main" className="mx-auto w-full max-w-[1120px] flex-1 px-5 py-10 md:px-8 md:py-14">
        {notice ? (
          <Notice title={notice.title} slug={event.slug}>{notice.text}</Notice>
        ) : (
          <>
            <Link href={`/e/${event.slug}`} className="inline-flex items-center gap-1.5 text-ui text-ink-300 hover:text-ink-50">
              <ArrowLeft {...ICON} className="size-4" />
              Change tickets
            </Link>
            <div className="mt-6 grid gap-10 lg:grid-cols-[minmax(0,1fr)_380px] lg:gap-14">
              <div className="min-w-0 lg:col-start-1 lg:row-start-1">
                <h1 className="poster text-[44px] leading-[0.95] md:text-[56px]">
                  {total === 0 ? "Get your tickets" : "Your details"}
                </h1>
                <p className="mt-3 max-w-[52ch] text-body text-ink-300">
                  {total === 0
                    ? "Free tickets. We'll show them straight after this step, each with its own QR code."
                    : "We'll hold your tickets for 15 minutes while you pay."}
                </p>
                {total > 0 && !paidOpen && (
                  <p className="mt-5 max-w-[60ch] rounded-sm border border-signal/60 px-4 py-3 text-ui text-ink-50">
                    <span className="font-semibold">Test mode.</span> Only you can buy paid tickets, because you organize
                    this event, until payments open to everyone. No real money is charged.
                  </p>
                )}
                <CheckoutForm
                  eventId={event.id}
                  slug={event.slug}
                  items={lines.map((l) => ({ ticket_type_id: l.type.id, quantity: l.quantity }))}
                  free={total === 0}
                  totalLabel={formatUGX(total)}
                />
              </div>

              <aside aria-labelledby="summary-heading" className="h-fit overflow-hidden rounded-lg bg-ink-900 ring-1 ring-ink-800 lg:col-start-2 lg:row-start-1 lg:sticky lg:top-6">
                <div className="px-5 pt-5">
                  <h2 id="summary-heading" className="text-caption font-medium text-ink-300">Your order</h2>
                  <p className="mt-2 font-semibold [overflow-wrap:anywhere]">{event.name}</p>
                  <ul className="mt-3 space-y-1.5 text-ui text-ink-300">
                    <li className="flex gap-2"><CalendarDays {...ICON} className="mt-0.5 size-4 shrink-0" />{formatEventDay(event.starts_at)}, {formatEventTime(event.starts_at)}</li>
                    <li className="flex gap-2"><MapPin {...ICON} className="mt-0.5 size-4 shrink-0" /><span className="[overflow-wrap:anywhere]">{event.venue}</span></li>
                  </ul>
                </div>
                <ul className="mt-4 divide-y divide-ink-800 border-t border-ink-800 px-5">
                  {lines.map((l) => (
                    <li key={l.type.id} className="flex items-baseline justify-between gap-4 py-3 text-ui">
                      <span className="min-w-0 [overflow-wrap:anywhere]">
                        <span className="font-mono tabular">{l.quantity} ×</span> {l.type.name}
                      </span>
                      <span className="shrink-0 font-mono tabular">
                        {l.type.price_ugx === 0 ? "Free" : formatUGX(l.quantity * l.type.price_ugx)}
                      </span>
                    </li>
                  ))}
                </ul>
                <div className="flex items-baseline justify-between gap-4 border-t border-ink-800 bg-ink-950/40 px-5 py-4">
                  <span className="text-ui text-ink-300">{count} {count === 1 ? "ticket" : "tickets"}</span>
                  <span className="font-mono text-h3 font-medium tabular">{total === 0 ? "Free" : formatUGX(total)}</span>
                </div>
              </aside>
            </div>
          </>
        )}
      </main>
      <PublicFooter />
    </div>
  )
}
