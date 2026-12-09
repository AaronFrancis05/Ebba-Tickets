import Link from "next/link"
import { CalendarPlus, ChevronRight, Plus } from "lucide-react"

import { Button } from "@/components/ui/button"
import { PageHeader } from "@/components/dashboard/page-header"
import { EmptyState } from "@/components/dashboard/empty-state"
import { LoadError } from "@/components/dashboard/load-error"
import { StatusBadge } from "@/components/dashboard/status-badge"
import { listEvents } from "@/lib/events"
import { formatEventDate, formatUGX } from "@/lib/format"

export const metadata = { title: "Events" }
export const dynamic = "force-dynamic"

export default async function EventsPage() {
  const { events, error } = await listEvents()
  if (error) console.error("listEvents failed", error)

  return (
    <>
      <PageHeader
        title="Events"
        description="Everything you've created, published or drafted."
        actions={
          <Button asChild size="sm">
            <Link href="/events/new">
              <Plus strokeWidth={1.75} aria-hidden="true" />
              Create event
            </Link>
          </Button>
        }
      />
      <div className="mt-8">
        {error ? (
          <LoadError retryHref="/events" />
        ) : events.length === 0 ? (
          <EmptyState
            icon={CalendarPlus}
            title="No events yet"
            action={
              <Button asChild>
                <Link href="/events/new">Create your first event</Link>
              </Button>
            }
          >
            Your events will be listed here with tickets sold, revenue and check-ins for each one.
          </EmptyState>
        ) : (
          <EventsTable events={events} />
        )}
      </div>
    </>
  )
}

function EventsTable({ events }) {
  return (
    <>
      {/* Desktop and tablet: table */}
      <div className="hidden overflow-hidden rounded-md border border-n-100 bg-n-0 md:block">
        <table className="w-full text-left text-ui">
          <thead className="border-b border-n-100 bg-n-25 text-caption text-n-500">
            <tr>
              <th scope="col" className="px-4 py-3 font-medium">Event</th>
              <th scope="col" className="px-4 py-3 font-medium">Date</th>
              <th scope="col" className="px-4 py-3 font-medium">Status</th>
              <th scope="col" className="px-4 py-3 text-right font-medium">Sold</th>
              <th scope="col" className="px-4 py-3 text-right font-medium">Revenue</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-n-100">
            {events.map((e) => (
              <tr key={e.id} className="group relative transition-colors hover:bg-n-25">
                <td className="max-w-[320px] px-4 py-3">
                  <Link href={`/events/${e.id}`} className="font-medium text-n-900 [overflow-wrap:anywhere] after:absolute after:inset-0 focus-visible:outline-none group-has-[a:focus-visible]:underline">
                    {e.name}
                  </Link>
                  <p className="truncate text-caption text-n-500">{e.venue}</p>
                </td>
                <td className="whitespace-nowrap px-4 py-3 text-n-700">{formatEventDate(e.starts_at)}</td>
                <td className="px-4 py-3"><StatusBadge status={e.status} startsAt={e.starts_at} /></td>
                <td className="whitespace-nowrap px-4 py-3 text-right font-mono text-n-900 tabular">
                  {e.sold.toLocaleString("en-UG")} <span className="text-n-500">/ {e.capacity.toLocaleString("en-UG")}</span>
                </td>
                <td className="whitespace-nowrap px-4 py-3 text-right font-mono text-n-900 tabular">{formatUGX(e.revenue)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Mobile: stacked rows */}
      <ul className="divide-y divide-n-100 overflow-hidden rounded-md border border-n-100 bg-n-0 md:hidden">
        {events.map((e) => (
          <li key={e.id}>
            <Link href={`/events/${e.id}`} className="flex items-center gap-3 p-4 active:bg-n-25">
              <div className="min-w-0 flex-1">
                <div className="flex items-start justify-between gap-3">
                  <p className="font-medium text-n-900 [overflow-wrap:anywhere]">{e.name}</p>
                  <StatusBadge status={e.status} startsAt={e.starts_at} className="shrink-0" />
                </div>
                <p className="mt-1 text-caption text-n-500">{formatEventDate(e.starts_at)} · {e.venue}</p>
                <p className="mt-2 font-mono text-caption text-n-700 tabular">
                  {e.sold.toLocaleString("en-UG")} / {e.capacity.toLocaleString("en-UG")} sold · {formatUGX(e.revenue)}
                </p>
              </div>
              <ChevronRight strokeWidth={1.75} className="size-[18px] shrink-0 text-n-400" aria-hidden="true" />
            </Link>
          </li>
        ))}
      </ul>
    </>
  )
}
