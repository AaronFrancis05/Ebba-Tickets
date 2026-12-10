import Image from "next/image"
import Link from "next/link"
import { ArrowRight, Check, CircleCheck, CircleX } from "lucide-react"

import Nav from "@/components/nav"
import { BearMark, Logo } from "@/components/logo"
import { Button } from "@/components/ui/button"
import { LiveTicket } from "@/components/marketing/live-ticket"

import heroImg from "@/public/images/hero.webp"
import concertsImg from "@/public/images/concerts.webp"
import festivalsImg from "@/public/images/festivals.webp"
import clubsImg from "@/public/images/clubs.webp"
import conferencesImg from "@/public/images/conferences.webp"
import closingImg from "@/public/images/closing.webp"
import footballImg from "@/public/images/football.webp"
import basketballImg from "@/public/images/basketball.webp"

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
  {
    q: "Can I sell free tickets?",
    a: "Yes. Set a ticket type's price to UGX 0 for free registration. Guests still get a live ticket that is checked at the door. Free tickets have no fee.",
  },
  {
    q: "How and when do I get my money?",
    a: "Add your MTN or Airtel number on the Payouts page. Money from an event becomes available 24 hours after it starts, which leaves time to sort out refunds. Then withdraw your balance to your mobile money in one step.",
  },
  {
    q: "What does Ebba Tickets cost?",
    a: "5% of each paid ticket, taken from the sale before payout. There is no monthly fee and your guests pay only the ticket price.",
  },
]

const pricingPoints = [
  "Guests pay the ticket price you set, with nothing added on top.",
  "Withdraw to your MTN or Airtel number from the dashboard.",
  "Money from an event can be withdrawn 24 hours after it starts.",
]

const nights = [
  {
    title: "Concerts",
    line: "Regular, VIP and table tiers, each with its own price and limit.",
    img: concertsImg,
    alt: "A fan filming a brightly lit stage on their phone",
    className: "lg:col-span-2 lg:row-span-2",
    sizes: "(min-width: 1024px) 560px, 100vw",
  },
  {
    title: "Club nights",
    line: "Guests buy at the door from their own phone.",
    img: clubsImg,
    alt: "People walking into a dark venue lit by coloured stage lights",
    className: "lg:row-span-2",
    sizes: "(min-width: 1024px) 280px, 50vw",
  },
  {
    title: "Festivals",
    line: "Every gate checks the live code, so copies fail at all of them.",
    img: festivalsImg,
    alt: "A festival crowd with hands raised under yellow stage lights",
    sizes: "(min-width: 1024px) 280px, 50vw",
  },
  {
    title: "Conferences",
    line: "Free or paid registration, checked in at the door.",
    img: conferencesImg,
    alt: "A seated conference audience facing the stage",
    className: "max-lg:order-last max-lg:col-span-2",
    sizes: "(min-width: 1024px) 280px, 100vw",
  },
  {
    title: "Football",
    line: "Tickets by stand, from the terraces to VIP.",
    img: footballImg,
    alt: "A football match under floodlights at night",
    className: "lg:col-span-2",
    imgClassName: "brightness-[1.4]",
    sizes: "(min-width: 1024px) 560px, 50vw",
  },
  {
    title: "Basketball",
    line: "Courtside and bleacher seats, each its own ticket type.",
    img: basketballImg,
    alt: "A basketball dropping through the hoop in a packed indoor arena",
    className: "lg:col-span-2",
    sizes: "(min-width: 1024px) 560px, 50vw",
  },
]

const sampleTiers = [
  { name: "Early bird", price: "UGX 30,000", sold: 200, of: 200 },
  { name: "Regular", price: "UGX 50,000", sold: 642, of: 900 },
  { name: "VIP", price: "UGX 150,000", sold: 88, of: 120 },
  { name: "Table for 6", price: "UGX 900,000", sold: 9, of: 15 },
]

const ICON = { strokeWidth: 1.75, "aria-hidden": true }

// What the gate scanner shows for each outcome (sample data, matches the sample ticket).
const scans = [
  {
    title: "The live ticket is scanned",
    tone: "bg-signal text-on-signal",
    icon: CircleCheck,
    status: "Valid",
    action: "Let them in",
    time: "8:42 pm",
    rows: [
      ["Holder", "Sarah Namuli"],
      ["Ticket", "Regular · 1 of 2"],
      ["Code", "Current, refreshed 12s ago"],
    ],
  },
  {
    title: "A screenshot is scanned",
    tone: "bg-ink-50 text-ink-950",
    icon: CircleX,
    status: "Not valid",
    action: "Ask for the live ticket",
    time: "8:44 pm",
    rows: [
      ["Reason", "Code expired 4 min ago"],
      ["Usually", "A screenshot or a forwarded photo"],
      ["Next step", "Guest opens their ticket link, scan again"],
    ],
  },
]

export default function Home() {
  return (
    <>
      <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-sm focus:bg-n-0 focus:px-4 focus:py-2 focus:shadow-1">
        Skip to content
      </a>
      <Nav />

      <main id="main">
        {/* Hero: night surface, real crowd photo */}
        <section className="relative isolate overflow-hidden bg-ink-950 text-ink-50">
          <Image
            src={heroImg}
            alt=""
            priority
            placeholder="blur"
            sizes="100vw"
            className="absolute inset-0 -z-10 size-full object-cover object-[40%_40%] opacity-90 -scale-x-100 light:hidden"
          />
          {/* Scrim keeps text at AA contrast over any part of the photo */}
          <div aria-hidden="true" className="absolute inset-0 -z-10 light:hidden bg-[linear-gradient(180deg,rgb(var(--scrim)/0.85)_0%,rgb(var(--scrim)/0.45)_40%,rgb(var(--scrim)/0.92)_100%)] lg:bg-[linear-gradient(90deg,rgb(var(--scrim)/0.92)_0%,rgb(var(--scrim)/0.6)_45%,rgb(var(--scrim)/0.1)_100%)]" />

          <div className="mx-auto grid max-w-[1120px] items-center gap-12 px-5 pt-14 pb-20 md:px-8 md:pt-20 md:pb-28 lg:min-h-[640px] lg:grid-cols-[1.25fr_1fr] lg:gap-10">
            <div>
              <h1 className="poster text-poster">
                Tickets that can&apos;t be copied
              </h1>
              <p className="mt-6 max-w-[48ch] text-body text-ink-300">
                Sell tickets for your event in Uganda. Guests pay with MTN or Airtel mobile money, no
                account needed. Every ticket&apos;s QR code changes every 30 seconds, so screenshots and
                forwarded tickets don&apos;t get through the gate.
              </p>
              <div className="mt-8 flex flex-col gap-3 sm:flex-row">
                <Button asChild size="lg" variant="signal">
                  <Link href="/sign-up">
                    Start selling tickets <ArrowRight {...ICON} />
                  </Link>
                </Button>
                <Button asChild size="lg" variant="outline-night">
                  <a href="#how-it-works">See how it works</a>
                </Button>
              </div>
              <p className="mt-8 flex flex-wrap items-center gap-x-3 gap-y-2 text-caption text-ink-300">
                <span>Guests pay with</span>
                <span className="rounded-sm border border-ink-700 px-2 py-1 font-medium text-ink-50">MTN Mobile Money</span>
                <span className="rounded-sm border border-ink-700 px-2 py-1 font-medium text-ink-50">Airtel Money</span>
              </p>
            </div>
            {/* Light theme: the crowd photo becomes a panel; in dark it is full-bleed behind the text */}
            <div aria-hidden="true" className="relative hidden aspect-[16/10] overflow-hidden rounded-lg light:block lg:aspect-[4/5]">
              <Image src={heroImg} alt="" placeholder="blur" sizes="(min-width: 1024px) 480px, 100vw" className="size-full object-cover object-[60%_40%]" />
            </div>
          </div>
        </section>

        {/* Event types: photo bento */}
        <section aria-labelledby="nights-title" className="bg-ink-950 text-ink-50">
          <div className="mx-auto max-w-[1120px] px-5 pb-20 md:px-8 md:pb-28">
            <div className="flex flex-col justify-between gap-4 border-t border-ink-800 pt-14 md:flex-row md:items-end">
              <h2 id="nights-title" className="poster text-display">Built for every crowd</h2>
              <p className="max-w-[40ch] text-body text-ink-300">
                Gigs, club nights, festivals, conferences and match days. Same tickets, same gate check.
              </p>
            </div>
            <ul className="mt-10 grid auto-rows-[220px] grid-cols-2 gap-3 lg:auto-rows-[240px] lg:grid-cols-4">
              {nights.map((n) => (
                <li
                  key={n.title}
                  className={`group relative isolate overflow-hidden rounded-md bg-ink-900 max-lg:first:col-span-2 ${n.className ?? ""}`}
                >
                  <Image
                    src={n.img}
                    alt={n.alt}
                    placeholder="blur"
                    sizes={n.sizes}
                    className={`absolute inset-0 -z-10 size-full object-cover transition-transform duration-300 ease-out group-hover:scale-[1.03] ${n.imgClassName ?? ""}`}
                  />
                  <div aria-hidden="true" className="absolute inset-0 -z-10 light:hidden bg-[linear-gradient(180deg,transparent_35%,rgb(var(--scrim)/0.9)_100%)]" />
                  <div className="flex h-full flex-col justify-end p-4 md:p-5">
                    <h3 className="poster text-[30px] leading-none text-white md:text-[36px]">{n.title}</h3>
                    <p className="mt-2 max-w-[34ch] text-caption text-white/80 md:text-ui">{n.line}</p>
                  </div>
                </li>
              ))}
            </ul>
          </div>
        </section>

        {/* Guests: mobile money */}
        <section id="how-it-works" className="scroll-mt-16">
          <div className="mx-auto grid max-w-[1120px] items-center gap-12 px-5 py-20 md:px-8 md:py-28 lg:grid-cols-2 lg:gap-16">
            <div>
              <p className="flex items-center gap-2 text-ui font-semibold text-n-900"><span aria-hidden="true" className="size-2.5 bg-signal" />For your guests</p>
              <h2 className="poster mt-3 text-display text-n-900">Pay with the phone they already have</h2>
              <p className="mt-5 max-w-[50ch] text-body text-n-700">
                Guests pick their tickets, type in a mobile money number and approve the PIN prompt
                that appears on their phone. Nothing to download, no password to remember.
              </p>
              <ul className="mt-6 space-y-3 text-body text-n-700">
                {["No account or app needed", "Prices shown in Ugandan shillings", "Ticket ready as soon as the payment is approved"].map((t) => (
                  <li key={t} className="flex gap-3">
                    <Check {...ICON} className="mt-1 size-[18px] shrink-0 text-brand" />
                    {t}
                  </li>
                ))}
              </ul>
            </div>

            {/* Real flow, drawn as UI: checkout, then the mobile money PIN prompt */}
            <div className="rounded-lg bg-n-50 px-5 py-10 md:px-10 md:py-14" aria-hidden="true">
              <div className="mx-auto w-full max-w-[340px]">
                <div className="rounded-md border border-n-100 bg-n-0 p-5">
                  <p className="text-caption text-n-500">Checkout · Friday Live on the Rooftop</p>
                  <div className="mt-4 space-y-2 text-ui">
                    <div className="flex items-baseline justify-between">
                      <span className="text-n-700">2 × Regular</span>
                      <span className="font-mono text-n-900 tabular">UGX 100,000</span>
                    </div>
                    <div className="flex items-baseline justify-between border-t border-n-100 pt-2">
                      <span className="font-medium text-n-900">Total</span>
                      <span className="font-mono font-medium text-n-900 tabular">UGX 100,000</span>
                    </div>
                  </div>
                  <p className="mt-4 text-caption text-n-500">Mobile money number</p>
                  <div className="mt-1 rounded-sm border border-n-200 px-3 py-2.5 font-mono text-ui text-n-900">077 •••• 512</div>
                  <div className="mt-4 flex h-11 items-center justify-center rounded-sm bg-brand text-ui font-medium text-white">Pay UGX 100,000</div>
                </div>
                <div className="relative -mt-4 ml-8 rounded-md bg-ink-900 p-4 text-ink-50 shadow-2 md:ml-12">
                  <p className="text-caption text-ink-300">MTN MoMo</p>
                  <p className="mt-1 text-ui">
                    Ebba Tickets is requesting <span className="font-mono tabular">UGX 100,000</span>. Enter your PIN to approve.
                  </p>
                  <div className="mt-3 h-10 rounded-sm border border-ink-700 px-3 font-mono leading-10 tracking-[0.4em] text-ink-300">••••</div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Gate: the live ticket next to what the gate phone shows for each outcome */}
        <section id="gate" className="scroll-mt-16 bg-ink-950 text-ink-50">
          <div className="mx-auto max-w-[1120px] px-5 py-20 md:px-8 md:py-28">
            <div className="grid gap-6 lg:grid-cols-2 lg:items-end">
              <div>
                <p className="flex items-center gap-2 text-ui font-semibold text-ink-50"><span aria-hidden="true" className="size-2.5 bg-signal" />At the gate</p>
                <h2 className="poster mt-3 text-display">Screenshots don&apos;t get in</h2>
              </div>
              <p className="max-w-[50ch] text-body text-ink-300">
                Your gate team scans the guest&apos;s screen with any phone. A live ticket carries
                the current code, so the guest walks straight in. A screenshot carries a code that has
                already expired, and the scanner says why, so nobody has to argue.
              </p>
            </div>

            <div className="mt-12 grid gap-6 lg:grid-cols-2 lg:gap-8">
              {/* Always-night panel so the white ticket and its notches read in both themes */}
              <div className="night flex items-center justify-center rounded-lg bg-ink-900 px-5 py-10 text-ink-50 ring-1 ring-ink-800 md:py-14">
                <LiveTicket />
              </div>

              <div className="flex flex-col gap-6">
                {scans.map((s) => (
                  <div key={s.title}>
                    <h3 className="text-ui font-semibold text-ink-50">{s.title}</h3>
                    <div className="mt-3 overflow-hidden rounded-md bg-ink-900 ring-1 ring-ink-800">
                      <div className={`flex items-start gap-4 px-5 py-4 ${s.tone}`}>
                        <s.icon {...ICON} className="mt-0.5 size-9 shrink-0" />
                        <div className="min-w-0">
                          <p className="poster text-[36px] leading-none">{s.status}</p>
                          <p className="mt-1 text-ui font-medium">{s.action}</p>
                        </div>
                        <span className="ml-auto shrink-0 font-mono text-caption opacity-75">{s.time}</span>
                      </div>
                      <dl className="divide-y divide-ink-800 px-5 text-ui">
                        {s.rows.map(([k, v]) => (
                          <div key={k} className="flex justify-between gap-6 py-3">
                            <dt className="shrink-0 text-ink-300">{k}</dt>
                            <dd className="text-right font-medium text-ink-50">{v}</dd>
                          </div>
                        ))}
                      </dl>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </section>

        {/* Organizers: the dashboard, drawn with sample data */}
        <section id="organizers" className="scroll-mt-16">
          <div className="mx-auto grid max-w-[1120px] items-center gap-12 px-5 py-20 md:px-8 md:py-28 lg:grid-cols-[1fr_1.25fr] lg:gap-16">
            <div>
              <p className="flex items-center gap-2 text-ui font-semibold text-n-900"><span aria-hidden="true" className="size-2.5 bg-signal" />For organizers</p>
              <h2 className="poster mt-3 text-display text-n-900">See every sale as it lands</h2>
              <p className="mt-5 max-w-[48ch] text-body text-n-700">
                Create an event, add ticket types with their own price and limit, and share the link.
                Sales and revenue update per ticket type, so you know when VIP is about to sell out.
              </p>
              <Button asChild size="lg" className="mt-8">
                <Link href="/sign-up">Create your first event</Link>
              </Button>
            </div>

            <figure className="rounded-lg border border-n-100 bg-n-0 p-5 md:p-6">
              <div className="flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <p className="truncate font-medium text-n-900">Friday Live on the Rooftop</p>
                  <p className="text-caption text-n-500">Fri 14 Mar, 8 pm · Kololo, Kampala</p>
                </div>
                <span className="shrink-0 rounded-sm bg-n-50 px-2 py-0.5 text-caption font-medium text-n-700">Sample data</span>
              </div>
              <dl className="mt-5 grid grid-cols-2 gap-3">
                <div className="rounded-md bg-ink-950 p-4 text-ink-50">
                  <dt className="text-caption text-ink-300">Tickets sold</dt>
                  <dd className="poster mt-1 text-[40px] leading-none tabular">939</dd>
                  <dd className="mt-1 text-caption text-ink-300">of 1,235</dd>
                </div>
                <div className="rounded-md border border-n-100 p-4">
                  <dt className="text-caption text-n-500">Revenue</dt>
                  <dd className="poster mt-1 text-[40px] leading-none text-n-900 tabular"><span className="mr-1 align-top font-sans text-caption font-medium normal-case">UGX</span>59.4M</dd>
                  <dd className="mt-1 text-caption text-n-500">before payout fees</dd>
                </div>
              </dl>
              <table className="mt-5 w-full text-ui">
                <caption className="sr-only">Sample sales by ticket type</caption>
                <thead>
                  <tr className="text-left text-caption text-n-500">
                    <th scope="col" className="pb-2 font-normal">Ticket type</th>
                    <th scope="col" className="pb-2 font-normal max-sm:hidden">Price</th>
                    <th scope="col" className="pb-2 text-right font-normal">Sold</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-n-100 border-t border-n-100">
                  {sampleTiers.map((t) => {
                    const pct = Math.round((t.sold / t.of) * 100)
                    return (
                      <tr key={t.name}>
                        <th scope="row" className="py-3 pr-3 text-left font-medium text-n-900">
                          {t.name}
                          <div className="mt-2 h-1.5 w-full max-w-[200px] overflow-hidden rounded-full bg-n-50">
                            <div className={`h-full rounded-full ${pct === 100 ? "bg-n-900" : "bg-signal"}`} style={{ width: `${pct}%` }} />
                          </div>
                        </th>
                        <td className="py-3 pr-3 font-mono text-n-700 tabular max-sm:hidden">{t.price}</td>
                        <td className="py-3 text-right font-mono text-n-900 tabular">
                          {pct === 100 ? <span className="font-sans text-caption font-medium">Sold out</span> : `${t.sold} / ${t.of}`}
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </figure>
          </div>
        </section>

        {/* Pricing: one fee, shown on a real ticket price */}
        <section id="pricing" className="scroll-mt-16 border-t border-n-100 bg-n-0">
          <div className="mx-auto grid max-w-[1120px] gap-12 px-5 py-20 md:px-8 md:py-28 lg:grid-cols-[1fr_1fr] lg:gap-16">
            <div>
              <h2 className="poster text-display text-n-900">5% per ticket sold</h2>
              <p className="mt-4 max-w-[46ch] text-body text-n-700">
                No monthly plan and no setup fee. We keep 5% of each paid ticket and send you the rest by mobile money.
              </p>
              <ul className="mt-8 flex flex-col gap-3 text-body text-n-700">
                {pricingPoints.map((p) => (
                  <li key={p} className="flex gap-3">
                    <Check {...ICON} className="mt-1 size-[18px] shrink-0 text-brand" />
                    <span>{p}</span>
                  </li>
                ))}
              </ul>
              <Button asChild size="lg" className="mt-10">
                <Link href="/sign-up">Start selling tickets</Link>
              </Button>
            </div>

            <figure className="self-start rounded-lg border border-n-100 bg-n-25 p-5 md:p-6">
              <figcaption className="text-ui font-medium text-n-900">One UGX 50,000 ticket</figcaption>
              <dl className="mt-4 divide-y divide-n-200 border-y border-n-200 text-ui">
                <div className="flex justify-between gap-6 py-3">
                  <dt className="text-n-700">Your guest pays</dt>
                  <dd className="font-mono text-n-900 tabular">UGX 50,000</dd>
                </div>
                <div className="flex justify-between gap-6 py-3">
                  <dt className="text-n-700">Ebba Tickets fee (5%)</dt>
                  <dd className="font-mono text-n-900 tabular">− UGX 2,500</dd>
                </div>
                <div className="flex items-baseline justify-between gap-6 py-4">
                  <dt className="font-medium text-n-900">You receive</dt>
                  <dd className="font-mono text-h3 font-medium text-n-900 tabular">UGX 47,500</dd>
                </div>
              </dl>
              <p className="mt-4 text-caption text-n-500">
                Free tickets cost nothing. The fee is the same for every ticket type, from regular to VIP tables.
              </p>
            </figure>
          </div>
        </section>

        {/* FAQ */}
        <section id="faq" className="scroll-mt-16 border-t border-n-100">
          <div className="mx-auto grid max-w-[1120px] gap-10 px-5 py-20 md:px-8 md:py-28 lg:grid-cols-[1fr_2fr]">
            <h2 className="poster text-display text-n-900">Questions</h2>
            <div className="divide-y divide-n-200 border-y border-n-200">
              {faqs.map((f) => (
                <details key={f.q} className="group">
                  <summary className="flex min-h-14 cursor-pointer list-none items-center justify-between gap-4 py-5 text-h3 font-medium text-n-900 [&::-webkit-details-marker]:hidden">
                    {f.q}
                    <span aria-hidden="true" className="font-mono text-h3 text-n-900 transition-transform duration-150 group-open:rotate-45">+</span>
                  </summary>
                  <p className="max-w-[62ch] pb-6 text-body text-n-700">{f.a}</p>
                </details>
              ))}
            </div>
          </div>
        </section>

        {/* Closing CTA: night in both concepts */}
        <section className="night relative isolate overflow-hidden bg-ink-950 text-ink-50">
          <Image src={closingImg} alt="" placeholder="blur" sizes="100vw" className="absolute inset-0 -z-10 size-full object-cover opacity-85" />
          <div aria-hidden="true" className="absolute inset-0 -z-10 bg-[linear-gradient(90deg,var(--ink-950)_10%,rgb(var(--scrim)/0.25)_100%)]" />
          <div className="mx-auto flex max-w-[1120px] flex-col gap-8 px-5 py-20 md:px-8 md:py-28 lg:flex-row lg:items-end lg:justify-between">
            <div>
              <h2 className="poster max-w-[12ch] text-poster">Your next event, sold out</h2>
              <p className="mt-6 max-w-[44ch] text-body text-ink-300">
                Set up your event and ticket types, then share the link. Guests pay from their phone.
              </p>
            </div>
            <Button asChild size="lg" variant="signal" className="self-start lg:self-auto">
              <Link href="/sign-up">
                Start selling tickets <ArrowRight {...ICON} />
              </Link>
            </Button>
          </div>
        </section>
      </main>

      <footer className="bg-ink-950 text-ink-300">
        <div className="mx-auto max-w-[1120px] px-5 md:px-8">
          <div className="flex flex-col gap-8 border-t border-ink-800 py-10 md:flex-row md:items-start md:justify-between">
            <div>
              <Logo tone="night" />
              <p className="mt-3 max-w-[36ch] text-caption">Event ticketing for Uganda. Mobile money payments and live QR tickets.</p>
            </div>
            <nav aria-label="Footer" className="grid grid-cols-2 gap-x-10 gap-y-2 text-ui">
              <a href="#how-it-works" className="hover:text-ink-50">How it works</a>
              <a href="#pricing" className="hover:text-ink-50">Pricing</a>
              <a href="#organizers" className="hover:text-ink-50">For organizers</a>
              <a href="#faq" className="hover:text-ink-50">FAQ</a>
              <Link href="/sign-in" className="hover:text-ink-50">Sign in</Link>
              <Link href="/sign-up" className="hover:text-ink-50">Start selling</Link>
            </nav>
          </div>
          <div className="flex items-center justify-between gap-4 border-t border-ink-800 py-6 text-caption">
            <p>© {new Date().getFullYear()} Ebba Tickets</p>
            <BearMark className="size-6 text-ink-700" />
          </div>
        </div>
      </footer>
    </>
  )
}
