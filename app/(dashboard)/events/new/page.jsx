import Link from "next/link"
import { ArrowLeft } from "lucide-react"
import { PageHeader } from "@/components/dashboard/page-header"
import { EventForm } from "@/components/dashboard/event-form"

export const metadata = { title: "Create event" }

export default function NewEventPage() {
  return (
    <>
      <nav aria-label="Breadcrumb" className="mb-4 text-ui">
        <Link href="/events" className="inline-flex items-center gap-1.5 text-n-500 hover:text-n-900">
          <ArrowLeft strokeWidth={1.75} className="size-4" aria-hidden="true" />
          Events
        </Link>
      </nav>
      <PageHeader title="Create event" description="Guests see these details on your event page and their ticket." />
      <EventForm />
    </>
  )
}
