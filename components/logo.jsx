import Link from "next/link"
import { cn } from "@/lib/utils"

// Brand mark: the backpack bear (public/brand/bear.svg), drawn in the current text colour,
// beside the wordmark set in the poster face. `tone="night"` is for dark surfaces.
export function BearMark({ className }) {
  return <span aria-hidden="true" className={cn("bear-mark inline-block size-8 shrink-0", className)} />
}

export function Logo({ href = "/", tone = "day", className }) {
  return (
    <Link
      href={href}
      className={cn(
        "inline-flex items-center gap-2",
        tone === "night" ? "text-ink-50" : "text-n-900",
        className
      )}
    >
      <BearMark className={tone === "night" ? "text-signal" : "text-brand"} />
      <span className="poster text-h3 leading-none tracking-[0.01em]">Ebba Tickets</span>
    </Link>
  )
}
