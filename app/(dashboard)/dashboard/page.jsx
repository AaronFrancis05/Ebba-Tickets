import Link from "next/link"
import { ArrowRight, Circle } from "lucide-react"

import { Button } from "@/components/ui/button"
import { PageHeader } from "@/components/dashboard/page-header"

export const metadata = { title: "Overview" }

const stats = [
  { label: "Tickets sold", hint: "Shows after your first sale" },
  { label: "Revenue", hint: "In UGX, before payouts" },
  { label: "Checked in", hint: "Counted at the gate" },
  { label: "Upcoming events", hint: "Published and on sale" },
]

const setup = [
  { title: "Create your first event", body: "Name, venue, date and start time.", href: "/events/new", cta: "Create event" },
  { title: "Add ticket types", body: "For example Regular, VIP and Table, each with a price and quantity.", href: "/events/new", cta: "Add tickets" },
  { title: "Check your account details", body: "Update your name, email and sign-in methods.", href: "/settings", cta: "Open settings" },
]

export default function OverviewPage() {
  return (
    <>
      <PageHeader
        title="Overview"
        description="Sales and check-ins across all your events."
        actions={
          <Button asChild size="sm">
            <Link href="/events/new">Create event</Link>
          </Button>
        }
      />

      <section aria-labelledby="stats-heading" className="mt-8">
        <h2 id="stats-heading" className="sr-only">Key numbers</h2>
        <dl className="grid grid-cols-2 overflow-hidden rounded-md border border-n-100 bg-n-0 lg:grid-cols-4">
          {stats.map((s, i) => (
            <div
              key={s.label}
              className={`p-5 ${i % 2 ? "border-l border-n-100" : ""} ${i > 1 ? "border-t border-n-100 lg:border-t-0" : ""} ${i === 2 ? "lg:border-l" : ""}`}
            >
              <dt className="text-caption text-n-500">{s.label}</dt>
              <dd className="mt-2 font-mono text-h2 font-medium text-n-400 tabular" aria-label="No data yet">—</dd>
              <dd className="mt-1 text-caption text-n-500">{s.hint}</dd>
            </div>
          ))}
        </dl>
      </section>

      <section aria-labelledby="setup-heading" className="mt-10">
        <h2 id="setup-heading" className="text-h3 font-semibold text-n-900">Get ready to sell</h2>
        <p className="mt-1 text-ui text-n-500">Three steps before your event page goes live.</p>
        <ol className="mt-5 divide-y divide-n-100 rounded-md border border-n-100 bg-n-0">
          {setup.map((step) => (
            <li key={step.title} className="flex flex-col gap-3 p-5 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex gap-3">
                <Circle strokeWidth={1.75} className="mt-0.5 size-5 shrink-0 text-n-400" aria-hidden="true" />
                <div>
                  <p className="font-medium text-n-900">{step.title}</p>
                  <p className="mt-0.5 text-ui text-n-500">{step.body}</p>
                </div>
              </div>
              <Button asChild variant="secondary" size="sm" className="self-start sm:self-auto">
                <Link href={step.href}>
                  {step.cta}
                  <ArrowRight strokeWidth={1.75} aria-hidden="true" />
                </Link>
              </Button>
            </li>
          ))}
        </ol>
      </section>
    </>
  )
}
