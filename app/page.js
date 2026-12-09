import Link from "next/link"
import { PricingTable } from "@clerk/nextjs"
import { Check, CircleCheck, CircleX, ScanLine, Smartphone } from "lucide-react"

import Nav from "@/components/nav"
import { Logo } from "@/components/logo"
import { Button } from "@/components/ui/button"
import { LiveTicket } from "@/components/marketing/live-ticket"

const faqs = [
  {
    q: "Do my guests need an account or an app?",
    a: "No. Guests choose their tickets, enter an MTN or Airtel number and approve the payment on their phone. Their ticket opens in the browser.",
  },
  {
    q: "Which payment methods are supported?",
    a: "MTN Mobile Money and Airtel Money. Prices are shown and charged in Ugandan shillings (UGX).",
  },
  {
    q: "Why does the QR code keep changing?",
    a: "Each ticket shows a new code every 30 seconds. At the gate, only the current code scans as valid, so a screenshot or a ticket forwarded on WhatsApp stops working within half a minute.",
  },
]

const ICON = { strokeWidth: 1.75, className: "size-[18px] shrink-0" }

export default function Home() {
  return (
    <>
      <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-sm focus:bg-n-0 focus:px-4 focus:py-2 focus:shadow-1">
        Skip to content
      </a>
      <Nav />

      <main id="main">
        {/* Hero */}
        <section className="mx-auto grid max-w-[1120px] items-center gap-12 px-5 pt-12 pb-16 md:px-8 md:pt-20 md:pb-24 lg:grid-cols-[1.1fr_1fr] lg:gap-16">
          <div>
            <h1 className="font-display text-display font-bold tracking-[-0.02em] text-n-900">
              Event tickets that can&apos;t be copied
            </h1>
            <p className="mt-6 max-w-[54ch] text-body text-n-700">
              Sell tickets for your event in Uganda. Guests pay with MTN or Airtel mobile money, no
              account needed. Every ticket&apos;s QR code changes every 30 seconds, so screenshots and
              forwarded tickets don&apos;t get through the gate.
            </p>
            <div className="mt-8 flex flex-col gap-3 sm:flex-row">
              <Button asChild size="lg">
                <Link href="/sign-up">Start selling tickets</Link>
              </Button>
              <Button asChild size="lg" variant="secondary">
                <a href="#how-it-works">See how it works</a>
              </Button>
            </div>
            <p className="mt-6 flex flex-wrap items-center gap-x-4 gap-y-2 text-caption text-n-500">
              <span>Payments by</span>
              <span className="font-medium text-n-700">MTN Mobile Money</span>
              <span className="font-medium text-n-700">Airtel Money</span>
            </p>
          </div>
          <LiveTicket />
        </section>

        {/* Buyers */}
        <section id="how-it-works" className="scroll-mt-20 border-y border-n-100 bg-n-0">
          <div className="mx-auto grid max-w-[1120px] gap-12 px-5 py-16 md:px-8 md:py-24 lg:grid-cols-2 lg:gap-16">
            <div className="lg:pt-4">
              <p className="flex items-center gap-2 text-ui font-medium text-brand">
                <Smartphone {...ICON} aria-hidden="true" /> For your guests
              </p>
              <h2 className="mt-3 font-display text-h2 font-bold text-n-900">
                Pay with the phone they already have
              </h2>
              <p className="mt-4 max-w-[52ch] text-body text-n-700">
                Guests pick their tickets, type in a mobile money number and approve the PIN prompt
                that appears on their phone. Nothing to download, no password to remember.
              </p>
              <ul className="mt-6 space-y-3 text-body text-n-700">
                {["No account or app needed", "Prices shown in Ugandan shillings", "Ticket ready as soon as the payment is approved"].map((t) => (
                  <li key={t} className="flex gap-3">
                    <Check {...ICON} className="mt-1 size-[18px] shrink-0 text-brand" aria-hidden="true" />
                    {t}
                  </li>
                ))}
              </ul>
            </div>

            {/* Real flow, drawn as UI: the mobile money approval prompt */}
            <div className="flex items-center justify-center rounded-md bg-n-50 px-5 py-10 md:py-14" aria-hidden="true">
              <div className="w-full max-w-[320px] space-y-3">
                <div className="rounded-md border border-n-100 bg-n-0 p-4">
                  <p className="text-caption text-n-500">Checkout · Friday Live on the Rooftop</p>
                  <div className="mt-3 flex items-baseline justify-between">
                    <span className="text-ui text-n-700">2 × Regular</span>
                    <span className="font-mono text-ui font-medium text-n-900 tabular">UGX 100,000</span>
                  </div>
                  <div className="mt-3 rounded-sm border border-n-200 px-3 py-2.5 font-mono text-ui text-n-900">
                    077 •••• 512
                  </div>
                </div>
                <div className="ml-6 rounded-md border border-n-100 bg-n-0 p-4 shadow-1">
                  <p className="text-ui text-n-900">
                    Ebba Tickets is requesting <span className="font-mono tabular">UGX 100,000</span>.
                    Enter your PIN to approve.
                  </p>
                  <div className="mt-3 h-10 rounded-sm border border-n-200 bg-n-25 px-3 font-mono leading-10 tracking-[0.4em] text-n-500">
                    ••••
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Organizers */}
        <section id="organizers" className="scroll-mt-20">
          <div className="mx-auto grid max-w-[1120px] gap-12 px-5 py-16 md:px-8 md:py-24 lg:grid-cols-2 lg:gap-16">
            <div className="lg:order-2 lg:pt-4">
              <p className="flex items-center gap-2 text-ui font-medium text-brand">
                <ScanLine {...ICON} aria-hidden="true" /> At the gate
              </p>
              <h2 className="mt-3 font-display text-h2 font-bold text-n-900">
                Copied tickets fail the scan
              </h2>
              <p className="mt-4 max-w-[52ch] text-body text-n-700">
                Your gate team scans the code on the guest&apos;s screen. A live ticket shows the
                current code and passes. A screenshot shows an old one and is turned away, with the
                reason on screen so nobody has to argue.
              </p>
              <p className="mt-4 max-w-[52ch] text-body text-n-700">
                Track sales for each ticket type from your organizer dashboard.
              </p>
            </div>

            <div className="grid content-center gap-3 rounded-md bg-n-50 px-5 py-10 md:py-14 lg:order-1" aria-hidden="true">
              <div className="mx-auto w-full max-w-[360px] rounded-md border border-n-100 bg-n-0 p-4">
                <div className="flex items-start gap-3">
                  <CircleCheck strokeWidth={1.75} className="mt-0.5 size-6 shrink-0 text-success" />
                  <div className="min-w-0">
                    <p className="font-medium text-n-900">Valid ticket. Let them in.</p>
                    <p className="mt-1 text-caption text-n-500">Regular · 1 of 2 · code 0X4F2KQ</p>
                  </div>
                </div>
              </div>
              <div className="mx-auto w-full max-w-[360px] rounded-md border border-n-100 bg-n-0 p-4">
                <div className="flex items-start gap-3">
                  <CircleX strokeWidth={1.75} className="mt-0.5 size-6 shrink-0 text-danger" />
                  <div className="min-w-0">
                    <p className="font-medium text-n-900">Code expired 4 min ago</p>
                    <p className="mt-1 text-caption text-n-500">
                      This looks like a screenshot. Ask the guest to open their ticket.
                    </p>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Pricing */}
        <section id="pricing" className="scroll-mt-20 border-t border-n-100 bg-n-0">
          <div className="mx-auto max-w-[1120px] px-5 py-16 md:px-8 md:py-24">
            <div className="max-w-[60ch]">
              <h2 className="font-display text-h2 font-bold text-n-900">Plans for organizers</h2>
              <p className="mt-3 text-body text-n-700">
                Your guests never need an account. Pick the plan that matches how many events you run.
              </p>
            </div>
            <div className="mt-10 min-h-24">
              <PricingTable />
            </div>
          </div>
        </section>

        {/* FAQ */}
        <section id="faq" className="scroll-mt-20 mx-auto max-w-[1120px] px-5 py-16 md:px-8 md:py-24">
          <div className="grid gap-10 lg:grid-cols-[1fr_2fr]">
            <h2 className="font-display text-h2 font-bold text-n-900">Questions</h2>
            <div className="divide-y divide-n-100 border-y border-n-100">
              {faqs.map((f) => (
                <details key={f.q} className="group">
                  <summary className="flex min-h-14 cursor-pointer list-none items-center justify-between gap-4 py-4 text-body font-medium text-n-900 [&::-webkit-details-marker]:hidden">
                    {f.q}
                    <span aria-hidden="true" className="font-mono text-h3 text-n-500 transition-transform duration-150 group-open:rotate-45">+</span>
                  </summary>
                  <p className="max-w-[62ch] pb-5 text-body text-n-700">{f.a}</p>
                </details>
              ))}
            </div>
          </div>
        </section>

        {/* Closing CTA */}
        <section className="border-t border-n-100">
          <div className="mx-auto flex max-w-[1120px] flex-col items-start justify-between gap-6 px-5 py-14 md:flex-row md:items-center md:px-8">
            <div>
              <h2 className="font-display text-h2 font-bold text-n-900">Selling tickets for your next event?</h2>
              <p className="mt-2 text-body text-n-700">Set up your event and ticket types in a few minutes.</p>
            </div>
            <Button asChild size="lg">
              <Link href="/sign-up">Start selling tickets</Link>
            </Button>
          </div>
        </section>
      </main>

      <footer className="border-t border-n-100 bg-n-0">
        <div className="mx-auto flex max-w-[1120px] flex-col gap-4 px-5 py-8 text-caption text-n-500 md:flex-row md:items-center md:justify-between md:px-8">
          <Logo />
          <p>© {new Date().getFullYear()} Ebba Tickets. Event ticketing for Uganda.</p>
        </div>
      </footer>
    </>
  )
}
