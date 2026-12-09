import Link from "next/link"
import { ArrowLeft, CalendarDays, CircleCheck, MapPin, ScanLine, SearchX } from "lucide-react"

import { Button } from "@/components/ui/button"
import { EmptyState } from "@/components/dashboard/empty-state"
import { LoadError } from "@/components/dashboard/load-error"
import { CheckInPanel } from "@/components/dashboard/check-in-panel"
import { GateLinks } from "@/components/dashboard/gate-links"
import { GuestList } from "@/components/dashboard/guest-list"
import { PublishPanel } from "@/components/dashboard/publish-panel"
import { StatusBadge } from "@/components/dashboard/status-badge"
import { getEvent, listGateLinks, listTickets } from "@/lib/events"
import { formatEventDate, formatUGX, isPast } from "@/lib/format"

export const dynamic = "force-dynamic"

export async function generateMetadata({ params }) {
  const { id } = await params
  const { event } = await getEvent(id)
  return { title: event?.name ?? "Event" }
}

function Breadcrumb() {
  return (
    <nav aria-label="Breadcrumb" className="text-ui">
      <Link href="/events" className="inline-flex items-center gap-1.5 text-n-500 hover:text-n-900">
        <ArrowLeft strokeWidth={1.75} className="size-4" aria-hidden="true" />
        Events
      </Link>
    </nav>
  )
}

export default async function EventPage({ params, searchParams }) {
  const { id } = await params
  const { created } = await searchParams
  const { event, error } = await getEvent(id)
  if (error) console.error("getEvent failed", error)

  if (error || !event) {
    return (
      <>
        <Breadcrumb />
        <div className="mt-6">
          {error ? (
            <LoadError what="this event" retryHref={`/events/${id}`} />
          ) : (
            <EmptyState
              icon={SearchX}
              title="We couldn't find this event"
              action={
                <Button asChild variant="secondary">
                  <Link href="/events">Back to events</Link>
                </Button>
              }
            >
              It may have been deleted, or the link is incomplete. Check the address or open it from your events list.
            </EmptyState>
          )}
        </div>
      </>
    )
  }

  const { tickets, error: ticketsError } = await listTickets(event.id)
  if (ticketsError) console.error("listTickets failed", ticketsError)
  const ended = isPast(event.starts_at)
  const { links, error: linksError } = await listGateLinks(event.id)
  if (linksError) console.error("listGateLinks failed", linksError)
  // Matches private.gate_status: links stop working 2 days after the start.
  const gateLinksExpired = Date.now() > new Date(event.starts_at).getTime() + 2 * 24 * 60 * 60 * 1000
  const scans = {}
  for (const t of tickets) if (t.checked_in_gate) scans[t.checked_in_gate] = (scans[t.checked_in_gate] ?? 0) + 1

  const stats = [
    { label: "Tickets sold", value: `${event.sold.toLocaleString("en-UG")} / ${event.capacity.toLocaleString("en-UG")}` },
    { label: "Revenue", value: formatUGX(event.revenue) },
    { label: "Ticket types", value: event.ticket_types.length },
  ]

  return (
    <>
      <Breadcrumb />

      {created && event.status === "draft" && (
        <p role="status" className="mt-4 flex items-start gap-2 rounded-sm border border-n-100 bg-n-0 p-3 text-ui text-n-700">
          <CircleCheck strokeWidth={1.75} className="mt-0.5 size-[18px] shrink-0 text-success" aria-hidden="true" />
          Event saved as a draft. Guests can&apos;t see it until you publish it below.
        </p>
      )}

      <header className="mt-6 border-b border-n-100 pb-6">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
          <div className="flex min-w-0 flex-wrap items-center gap-3">
            <h1 className="poster min-w-0 text-[36px] leading-none text-n-900 [overflow-wrap:anywhere]">{event.name}</h1>
            <StatusBadge status={event.status} startsAt={event.starts_at} />
          </div>
          <Button asChild className="shrink-0 self-start">
            <Link href={`/scan/${event.id}`}>
              <ScanLine strokeWidth={1.75} aria-hidden="true" />
              Open gate scanner
            </Link>
          </Button>
        </div>
        <dl className="mt-3 flex flex-col gap-2 text-ui text-n-700 sm:flex-row sm:gap-6">
          <div className="flex items-center gap-2">
            <dt><CalendarDays strokeWidth={1.75} className="size-[18px] text-n-500" aria-label="Date" /></dt>
            <dd>{formatEventDate(event.starts_at)}</dd>
          </div>
          <div className="flex min-w-0 items-center gap-2">
            <dt><MapPin strokeWidth={1.75} className="size-[18px] text-n-500" aria-label="Venue" /></dt>
            <dd className="[overflow-wrap:anywhere]">{event.venue}</dd>
          </div>
        </dl>
      </header>

      <PublishPanel eventId={event.id} slug={event.slug} status={event.status} started={ended} />

      <dl className="mt-8 grid grid-cols-1 overflow-hidden rounded-md border border-n-100 bg-n-0 sm:grid-cols-3">
        {stats.map((s, i) => (
          <div key={s.label} className={`p-5 ${i ? "border-t border-n-100 sm:border-t-0 sm:border-l" : ""}`}>
            <dt className="text-caption text-n-500">{s.label}</dt>
            <dd className="mt-2 font-mono text-h3 font-medium text-n-900 tabular">{s.value}</dd>
          </div>
        ))}
      </dl>

      {!ticketsError && tickets.length > 0 && (
        <CheckInPanel
          startsAt={event.starts_at}
          ticketTypes={event.ticket_types}
          tickets={tickets.map(({ id, ticket_type_id, checked_in_at, checked_in_by }) => ({ id, ticket_type_id, checked_in_at, checked_in_by }))}
        />
      )}

      <section aria-labelledby="tiers-heading" className="mt-10">
        <h2 id="tiers-heading" className="text-h3 font-semibold text-n-900">Ticket types</h2>
        <div className="mt-4 overflow-x-auto rounded-md border border-n-100 bg-n-0">
          <table className="w-full min-w-[480px] text-left text-ui">
            <thead className="border-b border-n-100 bg-n-25 text-caption text-n-500">
              <tr>
                <th scope="col" className="px-4 py-3 font-medium">Name</th>
                <th scope="col" className="px-4 py-3 text-right font-medium">Price</th>
                <th scope="col" className="px-4 py-3 text-right font-medium">Sold</th>
                <th scope="col" className="px-4 py-3 text-right font-medium">Remaining</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-n-100">
              {event.ticket_types.map((t) => (
                <tr key={t.id}>
                  <th scope="row" className="px-4 py-3 font-medium text-n-900 [overflow-wrap:anywhere]">{t.name}</th>
                  <td className="whitespace-nowrap px-4 py-3 text-right font-mono tabular">{t.price_ugx === 0 ? "Free" : formatUGX(t.price_ugx)}</td>
                  <td className="whitespace-nowrap px-4 py-3 text-right font-mono tabular">{t.sold.toLocaleString("en-UG")}</td>
                  <td className="whitespace-nowrap px-4 py-3 text-right font-mono tabular">{(t.quantity - t.sold).toLocaleString("en-UG")}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {ticketsError ? (
        <p role="alert" className="mt-10 rounded-md border border-n-100 bg-n-0 p-4 text-ui text-n-700">
          We couldn&apos;t load the guest list. Reload the page to try again.
        </p>
      ) : (
        <GuestList eventId={event.id} eventName={event.name} ticketTypes={event.ticket_types} tickets={tickets.filter((t) => t.source === "guest_list")} />
      )}

      {linksError ? (
        <p role="alert" className="mt-10 rounded-md border border-n-100 bg-n-0 p-4 text-ui text-n-700">
          We couldn&apos;t load the scanner links for gate staff. Reload the page to try again.
        </p>
      ) : (
        <GateLinks eventId={event.id} eventName={event.name} ended={gateLinksExpired} links={links} scans={scans} />
      )}

      {event.about && (
        <section aria-labelledby="about-heading" className="mt-10">
          <h2 id="about-heading" className="text-h3 font-semibold text-n-900">About the event</h2>
          <p className="mt-3 max-w-[62ch] whitespace-pre-line text-ui text-n-700">{event.about}</p>
        </section>
      )}
    </>
  )
}
