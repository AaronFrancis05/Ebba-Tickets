import Link from "next/link"
import { ArrowLeft, SearchX } from "lucide-react"

import { Button } from "@/components/ui/button"
import { EmptyState } from "@/components/dashboard/empty-state"

export const metadata = { title: "Event" }

// TODO: fetch the event by id from Supabase and render its detail view.
export default async function EventPage() {
  return (
    <>
      <nav aria-label="Breadcrumb" className="text-ui">
        <Link href="/events" className="inline-flex items-center gap-1.5 text-n-500 hover:text-n-900">
          <ArrowLeft strokeWidth={1.75} className="size-4" aria-hidden="true" />
          Events
        </Link>
      </nav>
      <div className="mt-6">
        <EmptyState
          icon={SearchX}
          title="We couldn't find this event"
          action={
            <Button asChild variant="secondary">
              <Link href="/events">Back to events</Link>
            </Button>
          }
        >
          It may have been deleted, or the link is incomplete. Check the address or open it from your events list.
        </EmptyState>
      </div>
    </>
  )
}
