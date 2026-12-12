import Link from "next/link"
import { ChevronRight } from "lucide-react"

import { PublicFooter, PublicHeader } from "@/components/event/public-shell"
import { TicketsSignIn } from "@/components/buyer/tickets-sign-in"
import { buyerEmail, ordersForEmail } from "@/lib/buyer"
import { emailEnabled } from "@/lib/email"
import { formatEventDay, formatEventTime, formatUGX } from "@/lib/format"
import { signOutBuyer } from "./actions"

export const dynamic = "force-dynamic"

export const metadata = {
  title: "My tickets",
  robots: { index: false, follow: false },
  referrer: "no-referrer",
}

const ICON = { strokeWidth: 1.75, "aria-hidden": true }

export default async function MyTicketsPage() {
  const email = await buyerEmail()
  const orders = email ? await ordersForEmail(email) : null

  return (
    <div className="flex min-h-dvh flex-col bg-ink-950 text-ink-50">
      <PublicHeader />
      <main id="main" className="mx-auto w-full max-w-[1120px] flex-1 px-5 py-10 md:px-8 md:py-14">
        <div className="max-w-[720px]">
          <h1 className="poster text-[44px] leading-[0.95] md:text-[56px]">My tickets</h1>
          {email ? <SignedIn email={email} orders={orders} /> : <SignedOut />}
        </div>
      </main>
      <PublicFooter />
    </div>
  )
}

function SignedOut() {
  const available = emailEnabled() || process.env.NODE_ENV !== "production"
  return (
    <>
      <p className="mt-4 max-w-[52ch] text-body text-ink-300">
        Lost your ticket link? Enter the email you bought with and we&apos;ll send a code. No account or password.
      </p>
      {available ? (
        <TicketsSignIn />
      ) : (
        <p className="mt-8 max-w-[60ch] rounded-sm border border-ink-700 px-4 py-3 text-ui text-ink-300">
          <span className="font-semibold text-ink-50">Signing in by email is coming soon.</span> For now, open your tickets
          from the order link you got after paying. If you lost it, ask the event organizer: they can find your order by
          your name or phone number.
        </p>
      )}
    </>
  )
}

function SignedIn({ email, orders }) {
  return (
    <>
      <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-2 text-body text-ink-300">
        <p className="[overflow-wrap:anywhere]">
          Signed in as <span className="font-semibold text-ink-50">{email}</span>
        </p>
        <form action={signOutBuyer}>
          <button type="submit" className="text-ui font-medium underline underline-offset-4 hover:text-ink-50">Sign out</button>
        </form>
      </div>

      {orders === null ? (
        <p role="alert" className="mt-8 rounded-sm border border-signal/60 px-4 py-3 text-ui">
          We couldn&apos;t load your tickets. Refresh the page to try again.
        </p>
      ) : orders.length === 0 ? (
        <div className="mt-8 rounded-sm border border-ink-700 px-4 py-4 text-ui text-ink-300">
          <p className="font-semibold text-ink-50">No tickets for this email yet.</p>
          <p className="mt-1">
            Tickets bought with a different email show up when you sign in with that one. Orders from before we asked for
            email are only on their order link.
          </p>
        </div>
      ) : (
        <ul className="mt-8 divide-y divide-ink-800 overflow-hidden rounded-lg bg-ink-900 ring-1 ring-ink-800">
          {orders.map((o) => {
            const past = new Date(o.starts_at).getTime() < Date.now() - 12 * 3_600_000
            return (
              <li key={o.token}>
                <Link
                  href={`/o/${o.token}`}
                  className="flex items-center gap-4 px-5 py-4 transition-colors hover:bg-ink-800 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-signal"
                >
                  <div className="min-w-0 flex-1">
                    <p className={`font-semibold [overflow-wrap:anywhere] ${past ? "text-ink-300" : ""}`}>{o.event_name}</p>
                    <p className="mt-0.5 text-caption text-ink-300 [overflow-wrap:anywhere]">
                      {formatEventDay(o.starts_at)}, {formatEventTime(o.starts_at)} · {o.venue}
                    </p>
                    <p className="mt-0.5 text-caption text-ink-300">
                      {o.tickets} {o.tickets === 1 ? "ticket" : "tickets"} · {o.total_ugx > 0 ? formatUGX(o.total_ugx) : "Free"}
                      {past && " · Past event"}
                    </p>
                  </div>
                  <ChevronRight {...ICON} className="size-5 shrink-0 text-ink-300" />
                </Link>
              </li>
            )
          })}
        </ul>
      )}
    </>
  )
}
