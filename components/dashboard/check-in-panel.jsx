"use client"

import { useEffect, useMemo, useState } from "react"
import { useRouter } from "next/navigation"
import { RefreshCw } from "lucide-react"

import { formatEventTime } from "@/lib/format"
import { cn } from "@/lib/utils"

const ICON = { strokeWidth: 1.75, "aria-hidden": true }
const MIN = 60_000
const BUCKETS = [5, 10, 15, 30, 60, 120] // minutes; pick the smallest that keeps the chart under ~24 bars
const MAX_BARS = 24
const MIN_BARS = 12
const REFRESH_MS = 20_000
// While the gate is open (3 h before start to 12 h after), keep the numbers fresh.
const LIVE_BEFORE_MS = 3 * 60 * MIN
const LIVE_AFTER_MS = 12 * 60 * MIN

function arrivals(times) {
  if (times.length === 0) return null
  const first = times[0]
  const last = times[times.length - 1]
  const span = (last - first) / MIN
  const size = (BUCKETS.find((b) => span / b < MAX_BARS) ?? BUCKETS.at(-1)) * MIN
  // Kampala is a whole-hour offset from UTC, so epoch-aligned buckets fall on :00, :15, :30…
  const lastBucket = Math.floor(last / size) * size
  // Always show at least MIN_BARS slots so one or two arrivals don't fill the whole chart.
  const start = Math.min(Math.floor(first / size) * size, lastBucket - (MIN_BARS - 1) * size)
  const count = Math.floor((last - start) / size) + 1
  const bars = Array.from({ length: count }, (_, i) => ({ from: start + i * size, to: start + (i + 1) * size, n: 0 }))
  for (const t of times) bars[Math.floor((t - start) / size)].n++
  return { bars, size }
}

const range = (b) => `${formatEventTime(b.from).replace(/ (am|pm)$/, "")}–${formatEventTime(b.to)}`

function useLiveRefresh(startsAt) {
  const router = useRouter()
  const [now, setNow] = useState(null)
  const [updatedAt, setUpdatedAt] = useState(null)
  useEffect(() => {
    setNow(Date.now())
    setUpdatedAt(Date.now())
  }, [])
  const start = new Date(startsAt).getTime()
  const live = now != null && now > start - LIVE_BEFORE_MS && now < start + LIVE_AFTER_MS
  useEffect(() => {
    if (!live) return
    const id = setInterval(() => {
      if (document.hidden) return
      router.refresh()
      setUpdatedAt(Date.now())
    }, REFRESH_MS)
    return () => clearInterval(id)
  }, [live, router])
  return { live, updatedAt }
}

function ArrivalsChart({ data }) {
  const [active, setActive] = useState(null)
  const max = Math.max(...data.bars.map((b) => b.n))
  const peak = data.bars.findIndex((b) => b.n === max)
  const shown = active ?? null
  // At most ~5 time labels, always including the first and last bar.
  const every = Math.max(1, Math.ceil(data.bars.length / 5))
  const labelled = (i) => i === 0 || i === data.bars.length - 1 || (i % every === 0 && data.bars.length - 1 - i >= every / 2)

  return (
    <figure className="mt-6">
      <figcaption className="flex flex-wrap items-baseline justify-between gap-2">
        <span className="text-ui font-medium text-n-900">Arrivals</span>
        <span className="text-caption text-n-500">
          Per {data.size / MIN} minutes · busiest {range(data.bars[peak])}, {max} in
        </span>
      </figcaption>

      <div className="relative mt-6" onMouseLeave={() => setActive(null)}>
        {shown != null && (
          <div
            role="status"
            className="pointer-events-none absolute -top-2 z-10 -translate-x-1/2 -translate-y-full whitespace-nowrap rounded-sm border border-n-100 bg-n-0 px-2.5 py-1.5 text-caption shadow-sm"
            style={{ left: `${((shown + 0.5) / data.bars.length) * 100}%` }}
          >
            <span className="text-n-500">{range(data.bars[shown])}</span>
            <span className="ml-2 font-mono font-medium text-n-900 tabular">{data.bars[shown].n} in</span>
          </div>
        )}
        <div className="flex h-36 items-end gap-0.5 border-b border-n-200" aria-hidden="true">
          {data.bars.map((b, i) => (
            <div
              key={b.from}
              onMouseEnter={() => setActive(i)}
              className="relative flex h-full min-w-0 flex-1 items-end"
            >
              {i === peak && shown == null && (
                <span className="absolute inset-x-0 text-center font-mono text-caption font-medium text-n-900 tabular" style={{ bottom: `calc(${(b.n / max) * 82}% + 4px)` }}>
                  {b.n}
                </span>
              )}
              <div
                className={cn(
                  "w-full rounded-t-[4px] bg-signal transition-opacity duration-150",
                  shown != null && shown !== i && "opacity-40"
                )}
                style={{ height: b.n ? `max(2px, ${(b.n / max) * 82}%)` : 0 }}
              />
            </div>
          ))}
        </div>
        <div className="relative mt-2 h-4 text-caption text-n-500" aria-hidden="true">
          {data.bars.map((b, i) =>
            labelled(i) ? (
              <span
                key={b.from}
                className={cn(
                  "absolute whitespace-nowrap tabular",
                  i === 0 ? "left-0" : i === data.bars.length - 1 ? "right-0" : "hidden -translate-x-1/2 sm:inline"
                )}
                style={i === 0 || i === data.bars.length - 1 ? undefined : { left: `${((i + 0.5) / data.bars.length) * 100}%` }}
              >
                {formatEventTime(i === data.bars.length - 1 ? b.to : b.from).replace(/:00 /, " ")}
              </span>
            ) : null
          )}
        </div>
      </div>

      <details className="mt-4 text-ui">
        <summary className="cursor-pointer text-n-500 hover:text-n-900">View arrivals as a table</summary>
        <table className="mt-2 w-full max-w-sm text-left">
          <thead className="text-caption text-n-500">
            <tr>
              <th scope="col" className="py-1.5 font-medium">Time</th>
              <th scope="col" className="py-1.5 text-right font-medium">Checked in</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-n-100">
            {data.bars.map((b) => (
              <tr key={b.from}>
                <td className="py-1.5 tabular">{range(b)}</td>
                <td className="py-1.5 text-right font-mono tabular">{b.n}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </details>
    </figure>
  )
}

/**
 * Who's through the gate: headline count, arrivals over time and a split by ticket type.
 * Refreshes itself every 20 s while the event is on.
 */
export function CheckInPanel({ startsAt, ticketTypes, tickets }) {
  const { live, updatedAt } = useLiveRefresh(startsAt)

  const { total, checked, times, lastAt, byType, byGate } = useMemo(() => {
    const times = tickets
      .filter((t) => t.checked_in_at)
      .map((t) => new Date(t.checked_in_at).getTime())
      .sort((a, b) => a - b)
    const byType = ticketTypes
      .map((tt) => {
        const mine = tickets.filter((t) => t.ticket_type_id === tt.id)
        return { id: tt.id, name: tt.name, total: mine.length, checked: mine.filter((t) => t.checked_in_at).length }
      })
      .filter((r) => r.total > 0)
    // Who let guests in: gate staff links by label, the organizer as "You".
    const gates = new Map()
    for (const t of tickets) if (t.checked_in_at) gates.set(t.checked_in_by ?? "You", (gates.get(t.checked_in_by ?? "You") ?? 0) + 1)
    const byGate = [...gates].map(([name, n]) => ({ name, n })).sort((a, b) => b.n - a.n)
    return { total: tickets.length, checked: times.length, times, lastAt: times.at(-1), byType, byGate }
  }, [tickets, ticketTypes])

  const data = useMemo(() => arrivals(times), [times])
  const pct = total ? Math.round((checked / total) * 100) : 0

  return (
    <section aria-labelledby="checkin-heading" className="mt-10">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 id="checkin-heading" className="text-h3 font-semibold text-n-900">Check-in</h2>
        {live && updatedAt && (
          <p className="inline-flex items-center gap-1.5 text-caption text-n-500">
            <RefreshCw {...ICON} className="size-3.5" />
            Updates every 20 seconds · last at {new Date(updatedAt).toLocaleTimeString("en-GB", { hour: "numeric", minute: "2-digit", second: "2-digit", hour12: true, timeZone: "Africa/Kampala" }).toLowerCase()}
          </p>
        )}
      </div>

      <div className="mt-4 rounded-md border border-n-100 bg-n-0 p-5">
        <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-2">
          <p className="text-n-900">
            <span className="font-mono text-[40px] font-medium leading-none tabular">{checked.toLocaleString("en-UG")}</span>
            <span className="ml-2 font-mono text-h3 text-n-500 tabular">/ {total.toLocaleString("en-UG")}</span>
            <span className="ml-3 text-ui text-n-700">checked in</span>
          </p>
          <p className="text-ui text-n-500 tabular">
            {total - checked === 0
              ? "Everyone is in"
              : `${(total - checked).toLocaleString("en-UG")} still to arrive`}
            {lastAt && ` · last at ${formatEventTime(lastAt)}`}
          </p>
        </div>
        <div
          role="progressbar"
          aria-label="Guests checked in"
          aria-valuemin={0}
          aria-valuemax={total}
          aria-valuenow={checked}
          aria-valuetext={`${checked} of ${total} checked in, ${pct}%`}
          className="mt-4 h-2 overflow-hidden rounded-full bg-n-100"
        >
          <div className="h-full rounded-full bg-signal" style={{ width: `${pct}%` }} />
        </div>

        {data ? (
          <ArrivalsChart data={data} />
        ) : (
          <p className="mt-5 text-ui text-n-500">
            Nobody has checked in yet. On the night, open the gate scanner on any phone. Arrivals show up here as
            guests come through.
          </p>
        )}

        {byGate.length > 1 && (
          <div className="mt-6 border-t border-n-100 pt-5">
            <h3 className="text-ui font-medium text-n-900">By gate</h3>
            <ul className="mt-3 space-y-3">
              {byGate.map((r) => (
                <li key={r.name} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 gap-y-1.5 sm:grid-cols-[minmax(0,160px)_minmax(0,1fr)_auto]">
                  <span className="truncate text-ui text-n-700">{r.name}</span>
                  <span className="col-span-2 row-start-2 h-1.5 overflow-hidden rounded-full bg-n-100 sm:col-span-1 sm:row-start-1 sm:col-start-2" aria-hidden="true">
                    <span className="block h-full rounded-full bg-n-900" style={{ width: `${(r.n / checked) * 100}%` }} />
                  </span>
                  <span className="font-mono text-ui text-n-900 tabular sm:col-start-3">{r.n}</span>
                </li>
              ))}
            </ul>
          </div>
        )}

        {byType.length > 1 && (
          <div className="mt-6 border-t border-n-100 pt-5">
            <h3 className="text-ui font-medium text-n-900">By ticket type</h3>
            <ul className="mt-3 space-y-3">
              {byType.map((r) => (
                <li key={r.id} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 gap-y-1.5 sm:grid-cols-[minmax(0,160px)_minmax(0,1fr)_auto]">
                  <span className="truncate text-ui text-n-700">{r.name}</span>
                  <span className="col-span-2 row-start-2 h-1.5 overflow-hidden rounded-full bg-n-100 sm:col-span-1 sm:row-start-1 sm:col-start-2" aria-hidden="true">
                    <span className="block h-full rounded-full bg-n-900" style={{ width: `${(r.checked / r.total) * 100}%` }} />
                  </span>
                  <span className="font-mono text-ui text-n-900 tabular sm:col-start-3">
                    {r.checked} <span className="text-n-500">/ {r.total}</span>
                  </span>
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>
    </section>
  )
}
