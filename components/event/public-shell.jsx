import Link from "next/link"

import { Logo } from "@/components/logo"
import { ThemeToggle } from "@/components/theme-toggle"

// Header and footer for guest-facing pages (public event pages). Follows the visitor's theme.
export function PublicHeader() {
  return (
    <header className="border-b border-ink-800 bg-ink-950 text-ink-50">
      <div className="mx-auto flex h-16 max-w-[1120px] items-center justify-between gap-4 px-5 md:px-8">
        <Logo tone="night" />
        <div className="flex items-center gap-2">
          <Link href="/tickets" className="inline-flex h-11 items-center rounded-sm px-3 text-ui font-medium text-ink-50 hover:bg-ink-800">
            My tickets
          </Link>
          <ThemeToggle />
        </div>
      </div>
    </header>
  )
}

export function PublicFooter() {
  return (
    <footer className="border-t border-ink-800 bg-ink-950 text-ink-300">
      <div className="mx-auto flex max-w-[1120px] flex-col gap-2 px-5 py-8 text-caption sm:flex-row sm:items-center sm:justify-between md:px-8">
        <p>Tickets sold with Ebba Tickets. Prices in Ugandan shillings (UGX).</p>
        <Link href="/" className="font-medium text-ink-50 underline-offset-4 hover:underline">
          Sell tickets for your own event
        </Link>
      </div>
    </footer>
  )
}
