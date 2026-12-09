import { FlaskConical } from "lucide-react"

import { formatUGX } from "@/lib/format"

const n = (x) => x.toLocaleString("en-UG")

/** Headline sales tiles for the organizer. `sales` comes from summarizeSales. */
export function SalesSummary({ event, sales }) {
  const stats = [
    { label: "Tickets sold", value: `${n(event.sold)} / ${n(event.capacity)}` },
    { label: "Revenue", value: formatUGX(event.revenue) },
    {
      label: "Waiting for payment",
      value: `${n(sales.held)} ${sales.held === 1 ? "ticket" : "tickets"}`,
      note: sales.waitingOrders > 0 ? `${sales.waitingOrders} ${sales.waitingOrders === 1 ? "buyer" : "buyers"} paying now` : null,
    },
  ]

  return (
    <>
      <dl className="mt-8 grid grid-cols-1 overflow-hidden rounded-md border border-n-100 bg-n-0 sm:grid-cols-3">
        {stats.map((s, i) => (
          <div key={s.label} className={`p-5 ${i ? "border-t border-n-100 sm:border-t-0 sm:border-l" : ""}`}>
            <dt className="text-caption text-n-500">{s.label}</dt>
            <dd className="mt-2 font-mono text-h3 font-medium text-n-900 tabular">{s.value}</dd>
            {s.note && <dd className="mt-1 text-caption text-n-500">{s.note}</dd>}
          </div>
        ))}
      </dl>
      {sales.testTickets > 0 && (
        <p className="mt-3 flex items-start gap-2 text-caption text-n-500">
          <FlaskConical strokeWidth={1.75} className="mt-px size-4 shrink-0" aria-hidden="true" />
          <span>
            Includes {n(sales.testTickets)} test-mode {sales.testTickets === 1 ? "ticket" : "tickets"} ({formatUGX(sales.testRevenue)}).
            They take seats but aren&apos;t counted as revenue, because no money was paid.
          </span>
        </p>
      )}
    </>
  )
}

/** Stock and money per ticket type, including tickets held for buyers paying now. */
export function TicketTypeTable({ ticketTypes, sales }) {
  return (
    <section aria-labelledby="tiers-heading" className="mt-10">
      <h2 id="tiers-heading" className="text-h3 font-semibold text-n-900">
        Ticket types
      </h2>
      <ul className="mt-4 divide-y divide-n-100 rounded-md border border-n-100 bg-n-0 sm:hidden">
        {ticketTypes.map((t) => {
          const { held = 0, revenue = 0 } = sales.byType[t.id] ?? {}
          const left = Math.max(t.quantity - t.sold - held, 0)
          return (
            <li key={t.id} className="px-4 py-3">
              <p className="flex items-baseline justify-between gap-3">
                <span className="min-w-0 font-medium text-n-900 [overflow-wrap:anywhere]">{t.name}</span>
                <span className="shrink-0 font-mono text-ui tabular">{t.price_ugx === 0 ? "Free" : formatUGX(t.price_ugx)}</span>
              </p>
              <dl className="mt-2 grid grid-cols-[auto_auto_auto_1fr] gap-x-5 gap-y-2 text-caption">
                {[
                  ["Sold", n(t.sold)],
                  ["Held", n(held)],
                  ["Left", t.sold >= t.quantity ? "Sold out" : n(left)],
                  ["Revenue", t.price_ugx === 0 ? "–" : formatUGX(revenue)],
                ].map(([k, v]) => (
                  <div key={k} className="min-w-0">
                    <dt className="text-n-500">{k}</dt>
                    <dd className="font-mono font-medium text-n-900 tabular [overflow-wrap:anywhere]">{v}</dd>
                  </div>
                ))}
              </dl>
            </li>
          )
        })}
      </ul>
      <div className="mt-4 hidden overflow-x-auto sm:block rounded-md border border-n-100 bg-n-0">
        <table className="w-full min-w-[620px] text-left text-ui">
          <thead className="border-b border-n-100 bg-n-25 text-caption text-n-500">
            <tr>
              <th scope="col" className="px-4 py-3 font-medium">
                Name
              </th>
              <th scope="col" className="px-4 py-3 text-right font-medium">
                Price
              </th>
              <th scope="col" className="px-4 py-3 text-right font-medium">
                Sold
              </th>
              <th scope="col" className="px-4 py-3 text-right font-medium">
                <abbr title="Held for buyers who are paying now" className="no-underline">
                  Held
                </abbr>
              </th>
              <th scope="col" className="px-4 py-3 text-right font-medium">
                Remaining
              </th>
              <th scope="col" className="px-4 py-3 text-right font-medium">
                Revenue
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-n-100">
            {ticketTypes.map((t) => {
              const { held = 0, revenue = 0 } = sales.byType[t.id] ?? {}
              const left = Math.max(t.quantity - t.sold - held, 0)
              return (
                <tr key={t.id}>
                  <th scope="row" className="px-4 py-3 font-medium text-n-900 [overflow-wrap:anywhere]">
                    {t.name}
                  </th>
                  <td className="whitespace-nowrap px-4 py-3 text-right font-mono tabular">
                    {t.price_ugx === 0 ? "Free" : formatUGX(t.price_ugx)}
                  </td>
                  <td className="whitespace-nowrap px-4 py-3 text-right font-mono tabular">{n(t.sold)}</td>
                  <td className={`whitespace-nowrap px-4 py-3 text-right font-mono tabular ${held ? "" : "text-n-500"}`}>{n(held)}</td>
                  <td className="whitespace-nowrap px-4 py-3 text-right font-mono tabular">
                    {t.sold >= t.quantity ? <span className="font-sans font-medium text-n-900">Sold out</span> : n(left)}
                  </td>
                  <td className="whitespace-nowrap px-4 py-3 text-right font-mono tabular">
                    {t.price_ugx === 0 ? "–" : formatUGX(revenue)}
                  </td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>
    </section>
  )
}
