import Link from "next/link"
import { Plus } from "lucide-react"

import { Button } from "@/components/ui/button"
import { PageHeader } from "@/components/dashboard/page-header"
import { LoadError } from "@/components/dashboard/load-error"
import { Overview, Setup } from "@/components/dashboard/overview"
import { getOverview, summarizeOverview } from "@/lib/overview"

export const metadata = { title: "Overview" }
export const dynamic = "force-dynamic"

export default async function OverviewPage() {
  const { events, checkedIn, refunds, error } = await getOverview()
  if (error) console.error("getOverview failed", error)
  const overview = summarizeOverview(events, checkedIn, Date.now())

  return (
    <>
      <PageHeader
        title="Overview"
        description={events.length > 0 ? "Sales and check-ins across all your events." : "Set up your first event and start selling tickets."}
        actions={
          <Button asChild size="sm">
            <Link href="/events/new">
              <Plus strokeWidth={1.75} aria-hidden="true" />
              Create event
            </Link>
          </Button>
        }
      />
      {error ? (
        <div className="mt-8">
          <LoadError what="your overview" retryHref="/dashboard" />
        </div>
      ) : events.length === 0 ? (
        <Setup events={events} setup={overview.setup} />
      ) : (
        <Overview events={events} overview={overview} refunds={refunds} />
      )}
    </>
  )
}
