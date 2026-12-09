import Image from "next/image"
import Link from "next/link"
import { cn } from "@/lib/utils"

// Logo: the backpack bear in white on a dark square (public/brand/logo.svg, also app/icon.svg
// and app/favicon.ico), beside the wordmark set in the poster face. `tone="night"` is for dark
// surfaces. BearMark is the bare bear (public/brand/bear.svg) in the current text colour.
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
      <Image
        src="/brand/logo.svg"
        alt=""
        width={32}
        height={32}
        unoptimized
        className={cn("size-8 shrink-0 rounded-sm", tone === "night" && "ring-1 ring-ink-800")}
      />
      <span className="poster text-h3 leading-none tracking-[0.01em]">Ebba Tickets</span>
    </Link>
  )
}
