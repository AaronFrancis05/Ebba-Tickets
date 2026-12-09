import Link from "next/link"
import { cn } from "@/lib/utils"

// Logo: the backpack bear on a transparent background, beside the wordmark set in the poster
// face. It takes the text colour: white on night surfaces (`tone="night"`), ink on day surfaces.
// Files: public/brand/logo.svg (ink), logo-white.svg, app/icon.svg (adapts to dark tabs), app/favicon.ico.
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
      <BearMark className="size-9" />
      <span className="poster text-h3 leading-none tracking-[0.01em]">Ebba Tickets</span>
    </Link>
  )
}
