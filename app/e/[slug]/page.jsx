import { notFound } from "next/navigation"
import { CalendarDays, CalendarPlus, MapPin, QrCode, Smartphone } from "lucide-react"

import { Button } from "@/components/ui/button"
import { PublicFooter, PublicHeader } from "@/components/event/public-shell"
import { ShareButton } from "@/components/event/share-button"
import { TicketPicker } from "@/components/event/ticket-picker"
import { getPublicEvent, isEventOrganizer, paidCheckoutOpen } from "@/lib/events"
import { mobileMoneyMaxUGX } from "@/lib/flutterwave"
import { formatEventDay, formatEventTime, isPast } from "@/lib/format"

export const dynamic = "force-dynamic"

const ICON = { strokeWidth: 1.75, "aria-hidden": true }

export async function generateMetadata({ params }) {
  const { slug } = await params
  const { event } = await getPublicEvent(slug)
  if (!event) return { title: "Event not available", robots: { index: false } }
  const description = `${formatEventDay(event.starts_at)}, ${formatEventTime(event.starts_at)} at ${event.venue}. Get tickets and pay with MTN or Airtel mobile money.`
  return {
    title: `${event.name} tickets`,
    description,
    openGraph: { title: event.name, description, type: "website" },
  }
}

export default async function PublicEventPage({ params }) {
  const { slug } = await params
  const { event, error } = await getPublicEvent(slug)
  if (error) {
    console.error("getPublicEvent failed", error)
    throw new Error("Could not load event")
  }
  if (!event) notFound()

  const ended = isPast(event.starts_at)
  const [organizer, paidOpen] = await Promise.all([isEventOrganizer(event.id), paidCheckoutOpen()])
  const soldOut = event.ticket_types.every((t) => t.quantity - t.sold <= 0)
  const mapsUrl = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(event.venue)}`

  return (
    <div className="flex min-h-dvh flex-col bg-ink-950 text-ink-50">
      <PublicHeader />

      <main id="main" className="mx-auto grid w-full max-w-[1120px] flex-1 gap-10 px-5 py-10 md:px-8 md:py-14 lg:grid-cols-[minmax(0,1fr)_380px] lg:gap-x-14 lg:gap-y-0">
        {/* Event details */}
        <div className="min-w-0 lg:col-start-1 lg:row-start-1">
          <p className="flex items-center gap-2 text-ui font-semibold">
            <span aria-hidden="true" className="size-2.5 bg-signal" />
            {ended ? "This event has ended" : soldOut ? "Sold out" : "Tickets on sale"}
          </p>
          <h1 className="poster mt-3 text-display [overflow-wrap:anywhere]">{event.name}</h1>

          <dl className="mt-8 grid gap-4 sm:grid-cols-2">
            <div className="flex gap-3">
              <dt className="mt-0.5 shrink-0"><CalendarDays {...ICON} className="size-5 text-ink-300" /><span className="sr-only">Date and time</span></dt>
              <dd>
                <p className="font-medium">{formatEventDay(event.starts_at)}</p>
                <p className="text-ui text-ink-300">Starts {formatEventTime(event.starts_at)}, Kampala time</p>
              </dd>
            </div>
            <div className="flex min-w-0 gap-3">
              <dt className="mt-0.5 shrink-0"><MapPin {...ICON} className="size-5 text-ink-300" /><span className="sr-only">Venue</span></dt>
              <dd className="min-w-0">
                <p className="font-medium [overflow-wrap:anywhere]">{event.venue}</p>
                <a href={mapsUrl} target="_blank" rel="noopener noreferrer" className="text-ui text-ink-300 underline underline-offset-4 hover:text-ink-50">
                  Open in Google Maps
                </a>
              </dd>
            </div>
          </dl>

          <div className="mt-8 flex flex-wrap gap-3">
            {!ended && (
              <Button asChild variant="outline-night">
                <a href={`/e/${event.slug}/calendar`} download={`${event.slug}.ics`}>
                  <CalendarPlus {...ICON} />
                  Add to calendar
                </a>
              </Button>
            )}
            <ShareButton title={event.name} />
          </div>
        </div>

        {/* Tickets: right after the details on mobile, a sticky column on desktop */}
        <div className="lg:sticky lg:top-8 lg:col-start-2 lg:row-span-2 lg:row-start-1 lg:self-start">
          <TicketPicker slug={event.slug} ticketTypes={event.ticket_types} ended={ended} canTestPay={organizer && !paidOpen} paidOpen={paidOpen} maxPayment={mobileMoneyMaxUGX()} />
        </div>

        {/* More about the event */}
        <div className="min-w-0 lg:col-start-1 lg:row-start-2">

          {event.about && (
            <section aria-labelledby="about-heading" className="border-t border-ink-800 pt-8 lg:mt-12">
              <h2 id="about-heading" className="text-h3 font-semibold">About this event</h2>
              <p className="mt-3 max-w-[62ch] whitespace-pre-line text-body text-ink-300 [overflow-wrap:anywhere]">{event.about}</p>
            </section>
          )}

          {!ended && (
            <section aria-labelledby="know-heading" className="mt-12 border-t border-ink-800 pt-8 first:mt-0 lg:first:mt-12">
              <h2 id="know-heading" className="text-h3 font-semibold">Good to know</h2>
              <ul className="mt-4 grid gap-4 sm:grid-cols-2">
                <li className="flex gap-3">
                  <Smartphone {...ICON} className="mt-0.5 size-5 shrink-0 text-ink-300" />
                  <p className="text-ui text-ink-300"><span className="font-medium text-ink-50">No account needed.</span> Pay with MTN Mobile Money or Airtel Money by approving the prompt on your phone.</p>
                </li>
                <li className="flex gap-3">
                  <QrCode {...ICON} className="mt-0.5 size-5 shrink-0 text-ink-300" />
                  <p className="text-ui text-ink-300"><span className="font-medium text-ink-50">Open your ticket at the gate.</span> Its QR code changes every 30 seconds, so screenshots won&apos;t scan.</p>
                </li>
              </ul>
            </section>
          )}
        </div>
      </main>

      <PublicFooter />
    </div>
  )
}
