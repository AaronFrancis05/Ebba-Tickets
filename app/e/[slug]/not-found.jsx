import Link from "next/link"
import { CalendarX } from "lucide-react"

import { Button } from "@/components/ui/button"
import { PublicFooter, PublicHeader } from "@/components/event/public-shell"

export default function EventNotFound() {
  return (
    <div className="flex min-h-dvh flex-col bg-ink-950 text-ink-50">
      <PublicHeader />
      <main id="main" className="mx-auto flex w-full max-w-[1120px] flex-1 flex-col justify-center px-5 py-20 md:px-8">
        <CalendarX strokeWidth={1.75} aria-hidden="true" className="size-10 text-ink-300" />
        <h1 className="poster mt-6 text-display">This event isn&apos;t available</h1>
        <p className="mt-4 max-w-[52ch] text-body text-ink-300">
          The organizer may not have published it yet, or may have taken it down. Check that you have the full link,
          or ask the organizer for it again.
        </p>
        <Button asChild variant="outline-night" className="mt-8 self-start">
          <Link href="/">Go to Ebba Tickets</Link>
        </Button>
      </main>
      <PublicFooter />
    </div>
  )
}
