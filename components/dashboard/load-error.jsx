import Link from "next/link"
import { CloudOff } from "lucide-react"
import { Button } from "@/components/ui/button"
import { EmptyState } from "@/components/dashboard/empty-state"

export function LoadError({ what = "your events", retryHref }) {
  return (
    <EmptyState
      icon={CloudOff}
      title={`We couldn't load ${what}`}
      action={
        <Button asChild variant="secondary">
          <Link href={retryHref}>Try again</Link>
        </Button>
      }
    >
      This is usually a connection problem. Nothing you saved has been lost.
    </EmptyState>
  )
}
