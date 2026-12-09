import { notFound } from "next/navigation"

import { Scanner } from "@/components/scan/scanner"
import { getEvent } from "@/lib/events"

export const dynamic = "force-dynamic"

export const metadata = {
  title: "Gate scanner",
  robots: { index: false, follow: false },
}

export default async function ScanPage({ params }) {
  const { id } = await params
  const { event, error } = await getEvent(id)
  if (error) {
    console.error("getEvent failed", error)
    throw new Error("Could not load event")
  }
  // RLS only returns the organizer's own events, so anyone else sees a 404.
  if (!event) notFound()

  return <Scanner event={{ id: event.id, name: event.name }} />
}
