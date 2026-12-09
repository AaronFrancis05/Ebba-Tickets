import Link from "next/link"
import { cn } from "@/lib/utils"

// Wordmark: a ticket stub glyph + name. The stub notch echoes the live ticket.
export function Logo({ href = "/", className }) {
  return (
    <Link href={href} className={cn("inline-flex items-center gap-2 text-n-900", className)}>
      <svg width="24" height="24" viewBox="0 0 24 24" aria-hidden="true">
        <path
          fill="var(--brand)"
          d="M4 5h16a1 1 0 0 1 1 1v3.5a2.5 2.5 0 0 0 0 5V18a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1v-3.5a2.5 2.5 0 0 0 0-5V6a1 1 0 0 1 1-1Z"
        />
        <path stroke="#fff" strokeWidth="1.5" strokeDasharray="1.5 2" d="M15 7v10" />
      </svg>
      <span className="font-display text-h3 font-bold tracking-[-0.01em]">Ebba Tickets</span>
    </Link>
  )
}
