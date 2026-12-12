"use client"

import { useEffect, useState } from "react"
import { CircleAlert, CircleCheck, CircleSlash, Clock, Download, FlaskConical, Search, XCircle } from "lucide-react"

import { Button } from "@/components/ui/button"
import { CopyLink } from "@/components/dashboard/guest-list"
import { downloadCsv, fileSlug, toCsv } from "@/lib/csv"
import { orderState } from "@/lib/sales"
import { formatEventDate, formatEventTime, formatUGX } from "@/lib/format"
import { formatUgPhone } from "@/lib/phone"

const ICON = { strokeWidth: 1.75, "aria-hidden": true }
const PAGE = 25
const field =
  "block h-10 w-full rounded-sm border border-n-200 bg-n-0 pl-9 pr-3 text-[16px] text-n-900 transition-colors placeholder:text-n-500 hover:border-n-400 focus-visible:border-n-900 focus-visible:outline-2 focus-visible:outline-offset-0 focus-visible:outline-signal lg:text-ui"

// Meaning is carried by the icon and the word; colour only marks the one state that needs action.
const STATES = {
  paid: { label: "Paid", icon: CircleCheck, tone: "text-n-900" },
  free: { label: "Confirmed", icon: CircleCheck, tone: "text-n-900" },
  test: { label: "Test payment", icon: FlaskConical, tone: "text-n-900" },
  waiting: { label: "Waiting for payment", icon: Clock, tone: "text-warning" },
  expired: { label: "Hold ran out", icon: CircleSlash, tone: "text-n-500" },
  cancelled: { label: "Cancelled", icon: XCircle, tone: "text-n-500" },
}

const GROUP = { paid: "paid", free: "paid", test: "paid", waiting: "waiting", expired: "closed", cancelled: "closed" }

// "2026-12-13 20:00" in Kampala time: sorts correctly and spreadsheets read it as a date.
const stamp = (iso) => {
  if (!iso) return ""
  const p = Object.fromEntries(
    new Intl.DateTimeFormat("en-GB", {
      timeZone: "Africa/Kampala", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hourCycle: "h23",
    }).formatToParts(new Date(iso)).map((x) => [x.type, x.value])
  )
  return `${p.year}-${p.month}-${p.day} ${p.hour}:${p.minute}`
}

// "0772 123 456": the way buyers write it, and spreadsheets keep it as text.
const localPhone = (e164) => {
  const d = String(e164 ?? "").replace("+256", "")
  return d ? `0${d.slice(0, 3)} ${d.slice(3, 6)} ${d.slice(6)}` : ""
}

const refundDue = (order) =>
  (order.payments ?? []).filter((p) => p.outcome === "refund_due").reduce((sum, p) => sum + p.amount_ugx, 0)

function Status({ state, order }) {
  const s = STATES[state]
  const Icon = s.icon
  const refund = refundDue(order)
  return (
    <>
      <span className={`inline-flex items-center gap-1.5 text-caption font-medium ${s.tone}`}>
        <Icon {...ICON} className="size-4 shrink-0" />
        {s.label}
        {state === "waiting" && <span className="font-normal text-n-500">until {formatEventTime(order.expires_at)}</span>}
      </span>
      {refund > 0 && (
        <span className="mt-0.5 flex items-center gap-1.5 text-caption font-medium text-warning">
          <CircleAlert {...ICON} className="size-4 shrink-0" />
          Refund {formatUGX(refund)}: paid after the tickets sold
        </span>
      )}
    </>
  )
}

/**
 * Every order for the event, newest first: who bought, what, how much and where it stands.
 * `now` comes from the server render so the waiting/expired split matches on both sides.
 */
export function OrderList({ orders, ticketTypes, now, eventName }) {
  const [origin, setOrigin] = useState("")
  const [show, setShow] = useState("all") // all | paid | waiting | closed
  const [query, setQuery] = useState("")
  const [limit, setLimit] = useState(PAGE)
  useEffect(() => setOrigin(window.location.origin), [])
  useEffect(() => setLimit(PAGE), [show, query])

  const typeName = Object.fromEntries(ticketTypes.map((t) => [t.id, t.name]))
  const sort = Object.fromEntries(ticketTypes.map((t) => [t.id, t.sort_order]))
  const rows = orders.map((o) => ({ ...o, state: orderState(o, now) }))
  const count = (g) => rows.filter((r) => GROUP[r.state] === g).length
  const filters = [
    { id: "all", label: "All", n: rows.length },
    { id: "paid", label: "Paid", n: count("paid") },
    { id: "waiting", label: "Waiting", n: count("waiting") },
    { id: "closed", label: "Closed", n: count("closed") },
  ]

  const q = query.trim().toLowerCase()
  const qDigits = q.replace(/\D/g, "").replace(/^0/, "")
  const visible = rows.filter(
    (r) =>
      (show === "all" || GROUP[r.state] === show) &&
      (!q ||
        r.buyer_name.toLowerCase().includes(q) ||
        r.buyer_email?.includes(q) ||
        (qDigits.length >= 3 && r.buyer_phone.includes(qDigits)))
  )
  const items = (r) =>
    [...(r.order_items ?? [])]
      .sort((a, b) => (sort[a.ticket_type_id] ?? 0) - (sort[b.ticket_type_id] ?? 0))
      .map((i) => `${i.quantity} × ${typeName[i.ticket_type_id] ?? "Ticket"}`)
      .join(", ")

  // Exports what the list shows: the chosen filter and search, every page.
  function exportCsv() {
    const header = ["Ordered at", "Buyer", "Phone", "Email", "Tickets", "Items", "Total (UGX)", "Status", "Paid at", "Refund due (UGX)", "Order link"]
    const data = visible.map((r) => [
      stamp(r.created_at),
      r.buyer_name,
      localPhone(r.buyer_phone),
      r.buyer_email ?? "",
      (r.order_items ?? []).reduce((n, i) => n + i.quantity, 0),
      items(r),
      r.total_ugx,
      STATES[r.state].label,
      stamp(r.paid_at),
      refundDue(r) || "",
      GROUP[r.state] === "paid" && origin ? `${origin}/o/${r.token}` : "",
    ])
    const suffix = [show !== "all" && show, q && "search"].filter(Boolean).join("-")
    downloadCsv(`${fileSlug(eventName)}-orders${suffix ? `-${suffix}` : ""}.csv`, toCsv(header, data))
  }
  const filtered = show !== "all" || Boolean(q)

  return (
    <section aria-labelledby="orders-heading" className="mt-10">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 id="orders-heading" className="text-h3 font-semibold text-n-900">Orders</h2>
        {rows.length > 0 && (
          <p className="text-ui text-n-500 tabular">
            {rows.length} {rows.length === 1 ? "order" : "orders"}
          </p>
        )}
      </div>
      <p className="mt-1 max-w-[62ch] text-ui text-n-500">
        Everyone who got tickets from your event page. A buyer who lost their tickets can get them back from the
        order link.
      </p>

      {rows.length === 0 ? (
        <p className="mt-4 rounded-md border border-dashed border-n-200 px-4 py-6 text-center text-ui text-n-500">
          No orders yet. They show up here as soon as someone gets tickets from your event page.
        </p>
      ) : (
        <>
          <div className="mt-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div role="group" aria-label="Show orders" className="inline-flex self-start overflow-x-auto rounded-sm border border-n-200 bg-n-0 p-0.5">
              {filters.map((f) => (
                <button
                  key={f.id}
                  type="button"
                  aria-pressed={show === f.id}
                  onClick={() => setShow(f.id)}
                  className={`h-9 shrink-0 rounded-[3px] px-3 text-ui transition-colors ${show === f.id ? "bg-n-900 text-n-0" : "text-n-700 hover:bg-n-50 hover:text-n-900"}`}
                >
                  {f.label} <span className="font-mono tabular opacity-70">{f.n}</span>
                </button>
              ))}
            </div>
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
            {rows.length > 6 && (
              <div className="relative sm:w-64">
                <label htmlFor="order-search" className="sr-only">Search orders by name, phone number or email</label>
                <Search {...ICON} className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-n-500" />
                <input
                  id="order-search"
                  type="search"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Name, phone or email"
                  autoComplete="off"
                  className={field}
                />
              </div>
            )}
              <Button type="button" variant="secondary" size="sm" onClick={exportCsv} disabled={visible.length === 0} className="self-start sm:self-auto">
                <Download {...ICON} />
                {filtered ? `Download CSV (${visible.length})` : "Download CSV"}
              </Button>
            </div>
          </div>

          {visible.length === 0 ? (
            <p className="mt-3 rounded-md border border-dashed border-n-200 px-4 py-6 text-center text-ui text-n-500">
              {q
                ? `No orders match "${query.trim()}".`
                : show === "waiting"
                  ? "Nobody is in the middle of paying right now."
                  : show === "paid"
                    ? "No paid orders yet."
                    : "No cancelled or expired orders."}
            </p>
          ) : (
            <ul className="mt-3 divide-y divide-n-100 overflow-hidden rounded-md border border-n-100 bg-n-0">
              {visible.slice(0, limit).map((r) => (
                <li key={r.id} className="grid gap-x-6 gap-y-2 px-4 py-3 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-center">
                  <div className="min-w-0">
                    <p className="flex flex-wrap items-baseline gap-x-2">
                      <span className="font-medium text-n-900 [overflow-wrap:anywhere]">{r.buyer_name}</span>
                      <a href={`tel:${r.buyer_phone}`} className="font-mono text-caption text-n-500 tabular underline-offset-2 hover:text-n-900 hover:underline">
                        {formatUgPhone(r.buyer_phone)}
                      </a>
                      {r.buyer_email && (
                        <a href={`mailto:${r.buyer_email}`} className="text-caption text-n-500 [overflow-wrap:anywhere] underline-offset-2 hover:text-n-900 hover:underline">
                          {r.buyer_email}
                        </a>
                      )}
                    </p>
                    <p className="mt-0.5 text-caption text-n-500 [overflow-wrap:anywhere]">
                      {items(r)} · {formatEventDate(r.created_at)}
                    </p>
                  </div>
                  <div className="flex items-center justify-between gap-4 sm:justify-end">
                    <div className="sm:text-right">
                      <p className="font-mono text-ui font-medium text-n-900 tabular">
                        {r.total_ugx === 0 ? "Free" : formatUGX(r.total_ugx)}
                      </p>
                      <p>
                        <Status state={r.state} order={r} />
                      </p>
                    </div>
                    {GROUP[r.state] === "paid" && origin ? (
                      <CopyLink url={`${origin}/o/${r.token}`} label="Copy order link" />
                    ) : (
                      <span className="hidden w-[150px] sm:block" aria-hidden="true" />
                    )}
                  </div>
                </li>
              ))}
            </ul>
          )}
          {visible.length > limit && (
            <div className="mt-3 flex justify-center">
              <Button variant="secondary" size="sm" onClick={() => setLimit((n) => n + PAGE * 4)}>
                Show {Math.min(visible.length - limit, PAGE * 4)} more
              </Button>
            </div>
          )}
        </>
      )}
    </section>
  )
}
