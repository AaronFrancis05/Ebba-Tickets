import { cn } from "@/lib/utils"
import { isPast } from "@/lib/format"

// Status is always written out, never colour alone (DESIGN.md).
export function StatusBadge({ status, startsAt, className }) {
  const past = startsAt && isPast(startsAt)
  const label = past ? "Ended" : status === "published" ? "On sale" : "Draft"
  return (
    <span
      className={cn(
        "inline-flex h-6 items-center rounded-sm px-2 text-caption font-medium",
        label === "On sale" && "bg-brand-tint text-n-900",
        label === "Draft" && "bg-n-50 text-n-700 ring-1 ring-inset ring-n-200",
        label === "Ended" && "bg-n-50 text-n-500",
        className
      )}
    >
      {label}
    </span>
  )
}
