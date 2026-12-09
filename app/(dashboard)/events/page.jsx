import Link from "next/link"
import { CalendarPlus, Plus } from "lucide-react"

import { Button } from "@/components/ui/button"
import { PageHeader } from "@/components/dashboard/page-header"
import { EmptyState } from "@/components/dashboard/empty-state"

export const metadata = { title: "Events" }

// TODO: load the organizer's events from Supabase. Until then this page shows its empty state.
const events = []

export default function EventsPage() {
  return (
    <>
      <PageHeader
        title="Events"
        description="Everything you've created, published or drafted."
        actions={
          <Button asChild size="sm">
            <Link href="/events/new">
              <Plus strokeWidth={1.75} aria-hidden="true" />
              Create event
            </Link>
          </Button>
        }
      />
      <div className="mt-8">
        {events.length === 0 && (
          <EmptyState
            icon={CalendarPlus}
            title="No events yet"
            action={
              <Button asChild>
                <Link href="/events/new">Create your first event</Link>
              </Button>
            }
          >
            Your events will be listed here with tickets sold, revenue and check-ins for each one.
          </EmptyState>
        )}
      </div>
    </>
  )
}
