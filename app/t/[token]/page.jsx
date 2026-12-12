import { notFound } from "next/navigation"

import { PublicFooter, PublicHeader } from "@/components/event/public-shell"
import { SaveOffline } from "@/components/ticket/save-offline"
import { TicketView } from "@/components/ticket/ticket-view"
import { getTicketByToken } from "@/lib/events"

export const dynamic = "force-dynamic"

export async function generateMetadata({ params }) {
  const { token } = await params
  const { ticket } = await getTicketByToken(token)
  // Ticket links are private: never index them.
  return {
    title: ticket ? `Your ticket: ${ticket.event_name}` : "Ticket not found",
    robots: { index: false, follow: false },
    manifest: `/t/${token}/manifest.webmanifest`,
    referrer: "no-referrer",
  }
}

export default async function TicketPage({ params }) {
  const { token } = await params
  const { ticket, error } = await getTicketByToken(token)
  if (error) {
    console.error("getTicketByToken failed", error)
    throw new Error("Could not load ticket")
  }
  if (!ticket) notFound()

  return (
    <div className="flex min-h-dvh flex-col bg-ink-950 text-ink-50">
      <PublicHeader />
      <main id="main" className="flex flex-1 items-start justify-center px-5 py-10 md:py-14">
        <div className="w-full max-w-[380px]">
          <TicketView ticket={ticket} />
          <div className="mt-6">
            <SaveOffline paths={[`/t/${token}`]} />
          </div>
        </div>
      </main>
      <PublicFooter />
    </div>
  )
}
