import Link from "next/link"
import { ArrowRight, ChevronRight, Circle, CircleAlert, CircleCheck, FilePen } from "lucide-react"

import { Button } from "@/components/ui/button"
import { StatusBadge } from "@/components/dashboard/status-badge"
import { formatEventDate, formatUGX } from "@/lib/format"

const ICON = { strokeWidth: 1.75, "aria-hidden": true }
const n = (x) => x.toLocaleString("en-UG")
const plural = (k, one, many) => `${n(k)} ${k === 1 ? one : many}`

function Stats({ o, eventCount }) {
  const stats = [
    { label: "Tickets sold", value: n(o.sold), note: `Across ${plural(eventCount, "event", "events")}` },
    {
      label: "Revenue",
      value: (
        <>
          <span className="mr-1.5 text-ui font-normal text-n-500">UGX</span>
          <span className="whitespace-nowrap">{n(o.revenue)}</span>
        </>
      ),
      note: "Paid with mobile money",
    },
    {
      label: "Checked in",
      value: n(o.checkedIn),
      note: o.sold > 0 ? `${Math.round((o.checkedIn / o.sold) * 100)}% of tickets sold` : "Counted at the gate",
    },
    {
      label: "On sale",
      value: n(o.onSale.length),
      note: o.drafts.length > 0 ? `${plural(o.drafts.length, "draft", "drafts")} not on sale yet` : "Upcoming events",
    },
  ]
  return (
    <section aria-labelledby="stats-heading" className="mt-8">
      <h2 id="stats-heading" className="sr-only">Key numbers</h2>
      <dl className="grid grid-cols-2 overflow-hidden rounded-md border border-n-100 bg-n-0 lg:grid-cols-4">
        {stats.map((s, i) => (
          <div
            key={s.label}
            className={`min-w-0 p-4 sm:p-5 ${i % 2 ? "border-l border-n-100" : ""} ${i > 1 ? "border-t border-n-100 lg:border-t-0" : ""} ${i === 2 ? "lg:border-l" : ""}`}
          >
            <dt className="text-caption text-n-500">{s.label}</dt>
            <dd className="mt-2 font-mono text-h3 font-medium text-n-900 tabular [overflow-wrap:anywhere] sm:text-h2">{s.value}</dd>
            <dd className="mt-1 text-caption text-n-500">{s.note}</dd>
          </div>
        ))}
      </dl>
    </section>
  )
}

/** Things the organizer should act on: refunds owed, and upcoming events still in draft. */
function Attention({ refunds, drafts }) {
  const items = [
    ...refunds.map((r) => ({
      key: r.id,
      icon: CircleAlert,
      tone: "text-warning",
      title: `Refund ${formatUGX(r.amount)} to ${r.buyer}`,
      body: `Paid for ${r.eventName} after the tickets sold out. Refund it in your Flutterwave dashboard.`,
      href: r.eventId ? `/events/${r.eventId}` : "/events",
      cta: "View order",
    })),
    ...drafts.map((e) => ({
      key: e.id,
      icon: FilePen,
      tone: "text-n-500",
      title: `${e.name} isn't on sale yet`,
      body: e.ticket_types.length === 0 ? "Add ticket types, then publish it." : `Publish it to start selling. It starts ${formatEventDate(e.starts_at)}.`,
      href: `/events/${e.id}`,
      cta: "Open event",
    })),
  ]
  if (items.length === 0) return null
  const shown = items.slice(0, 5)

  return (
    <section aria-labelledby="attention-heading" className="mt-10">
      <h2 id="attention-heading" className="text-h3 font-semibold text-n-900">Needs your attention</h2>
      <ul className="mt-4 divide-y divide-n-100 rounded-md border border-n-100 bg-n-0">
        {shown.map((it) => {
          const Icon = it.icon
          return (
            <li key={it.key}>
              <Link href={it.href} className="flex items-start gap-3 p-4 transition-colors hover:bg-n-25 active:bg-n-25 sm:p-5">
                <Icon {...ICON} className={`mt-0.5 size-5 shrink-0 ${it.tone}`} />
                <div className="min-w-0 flex-1">
                  <p className="font-medium text-n-900 [overflow-wrap:anywhere]">{it.title}</p>
                  <p className="mt-0.5 text-ui text-n-500">{it.body}</p>
                </div>
                <span className="sr-only">{it.cta}</span>
                <ChevronRight {...ICON} className="mt-0.5 size-[18px] shrink-0 text-n-400" />
              </Link>
            </li>
          )
        })}
      </ul>
      {items.length > shown.length && (
        <p className="mt-2 text-caption text-n-500">And {plural(items.length - shown.length, "more item", "more items")}.</p>
      )}
    </section>
  )
}

function Upcoming({ events }) {
  const shown = events.slice(0, 5)
  return (
    <section aria-labelledby="upcoming-heading" className="mt-10">
      <div className="flex items-baseline justify-between gap-4">
        <h2 id="upcoming-heading" className="text-h3 font-semibold text-n-900">Coming up</h2>
        <Link href="/events" className="text-ui font-medium text-n-700 underline-offset-4 hover:text-n-900 hover:underline">
          All events
        </Link>
      </div>
      {shown.length === 0 ? (
        <div className="mt-4 flex flex-col gap-3 rounded-md border border-n-100 bg-n-0 p-5 sm:flex-row sm:items-center sm:justify-between">
          <p className="text-ui text-n-500">No upcoming events. Your past events are under All events.</p>
          <Button asChild variant="secondary" size="sm" className="self-start sm:self-auto">
            <Link href="/events/new">Create event</Link>
          </Button>
        </div>
      ) : (
        <ul className="mt-4 divide-y divide-n-100 rounded-md border border-n-100 bg-n-0">
          {shown.map((e) => {
            const pct = e.capacity > 0 ? Math.min(100, Math.round((e.sold / e.capacity) * 100)) : 0
            return (
              <li key={e.id}>
                <Link href={`/events/${e.id}`} className="flex items-center gap-3 p-4 transition-colors hover:bg-n-25 active:bg-n-25 sm:p-5">
                  <div className="min-w-0 flex-1">
                    <div className="flex items-start justify-between gap-3">
                      <p className="min-w-0 font-medium text-n-900 [overflow-wrap:anywhere]">{e.name}</p>
                      <StatusBadge status={e.status} startsAt={e.starts_at} className="shrink-0" />
                    </div>
                    <p className="mt-1 text-caption text-n-500">{formatEventDate(e.starts_at)} · {e.venue}</p>
                    {e.capacity === 0 ? (
                      <p className="mt-3 text-caption text-n-500">No ticket types yet</p>
                    ) : (
                      <>
                        <p className="mt-3 flex justify-between gap-3 font-mono text-caption text-n-700 tabular">
                          <span>{n(e.sold)} / {n(e.capacity)} sold</span>
                          <span>{formatUGX(e.revenue)}</span>
                        </p>
                        <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-n-100" aria-hidden="true">
                          <div className="h-full rounded-full bg-n-700" style={{ width: `${pct}%` }} />
                        </div>
                      </>
                    )}
                  </div>
                  <ChevronRight {...ICON} className="size-[18px] shrink-0 text-n-400" />
                </Link>
              </li>
            )
          })}
        </ul>
      )}
    </section>
  )
}

/** The three steps to a first sale, ticked off as they're done. Hidden once all are. */
export function Setup({ events, setup }) {
  if (setup.event && setup.tickets && setup.published) return null
  const firstNoTypes = events.find((e) => e.ticket_types.length === 0)
  const firstDraft = events.find((e) => e.status !== "published")
  const steps = [
    { done: setup.event, title: "Create your first event", body: "Name, venue, date and start time.", href: "/events/new", cta: "Create event" },
    {
      done: setup.tickets,
      title: "Add ticket types",
      body: "For example Regular, VIP and Table, each with a price and quantity.",
      href: firstNoTypes ? `/events/${firstNoTypes.id}` : "/events/new",
      cta: "Add tickets",
    },
    {
      done: setup.published,
      title: "Publish your event",
      body: "Your event page goes live and guests can get tickets.",
      href: firstDraft ? `/events/${firstDraft.id}` : "/events",
      cta: "Publish",
    },
  ]
  const left = steps.filter((s) => !s.done).length

  return (
    <section aria-labelledby="setup-heading" className="mt-10">
      <h2 id="setup-heading" className="text-h3 font-semibold text-n-900">Get ready to sell</h2>
      <p className="mt-1 text-ui text-n-500">
        {left === 3 ? "Three steps before your event page goes live." : `${left === 1 ? "One step" : "Two steps"} left before your event page goes live.`}
      </p>
      <ol className="mt-5 divide-y divide-n-100 rounded-md border border-n-100 bg-n-0">
        {steps.map((step, i) => {
          const blocked = !step.done && steps.slice(0, i).some((s) => !s.done)
          return (
            <li key={step.title} className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between sm:p-5">
              <div className="flex gap-3">
                {step.done ? (
                  <CircleCheck {...ICON} className="mt-0.5 size-5 shrink-0 text-n-900" />
                ) : (
                  <Circle {...ICON} className="mt-0.5 size-5 shrink-0 text-n-400" />
                )}
                <div>
                  <p className={`font-medium ${step.done ? "text-n-500 line-through decoration-n-300" : "text-n-900"}`}>
                    {step.title}
                    {step.done && <span className="sr-only"> (done)</span>}
                  </p>
                  {!step.done && <p className="mt-0.5 text-ui text-n-500">{step.body}</p>}
                </div>
              </div>
              {!step.done && !blocked && (
                <Button asChild variant="secondary" size="sm" className="self-start sm:self-auto">
                  <Link href={step.href}>
                    {step.cta}
                    <ArrowRight {...ICON} />
                  </Link>
                </Button>
              )}
            </li>
          )
        })}
      </ol>
    </section>
  )
}

/** The organizer's overview. `overview` comes from summarizeOverview. */
export function Overview({ events, overview, refunds }) {
  return (
    <>
      <Stats o={overview} eventCount={events.length} />
      <Attention refunds={refunds} drafts={overview.drafts} />
      <Upcoming events={overview.upcoming} />
      <Setup events={events} setup={overview.setup} />
    </>
  )
}
