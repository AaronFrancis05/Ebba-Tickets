import { notFound } from "next/navigation"
import { Ban } from "lucide-react"

import { Scanner } from "@/components/scan/scanner"
import { gateCheckIn, gateCounts } from "@/app/g/actions"
import { getGateByToken } from "@/lib/events"

export const dynamic = "force-dynamic"

export const metadata = {
  title: "Gate scanner",
  robots: { index: false, follow: false },
  referrer: "no-referrer",
}

const STOPPED = {
  switched_off: "The organizer switched this scanner link off.",
  expired: "Scanner links stop working 2 days after the event starts.",
}

export default async function GatePage({ params }) {
  const { token } = await params
  const { gate, error } = await getGateByToken(token)
  if (error) {
    console.error("getGateByToken failed", error)
    throw new Error("Could not load scanner link")
  }
  if (!gate) notFound()

  if (gate.status !== "active") {
    return (
      <main className="night flex min-h-dvh flex-col items-center justify-center gap-3 bg-ink-950 px-8 text-center text-ink-50">
        <Ban strokeWidth={1.75} aria-hidden="true" className="size-10 text-ink-300" />
        <h1 className="text-h3 font-semibold">This scanner link no longer works</h1>
        <p className="max-w-[36ch] text-ui text-ink-300">
          {STOPPED[gate.status]} If you&apos;re working the gate at {gate.event_name}, ask the organizer for a new link.
        </p>
      </main>
    )
  }

  return (
    <Scanner
      eventName={gate.event_name}
      subtitle={gate.label}
      onCheck={gateCheckIn.bind(null, token)}
      onCounts={gateCounts.bind(null, token)}
    />
  )
}
