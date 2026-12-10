"use client"

import Link from "next/link"
import { usePathname } from "next/navigation"
import { CalendarDays, LayoutGrid, Settings, Wallet } from "lucide-react"
import { UserButton } from "@clerk/nextjs"

import { Logo } from "@/components/logo"
import { cn } from "@/lib/utils"

const nav = [
  { href: "/dashboard", label: "Overview", icon: LayoutGrid },
  { href: "/events", label: "Events", icon: CalendarDays },
  { href: "/payouts", label: "Payouts", icon: Wallet },
  { href: "/settings", label: "Settings", icon: Settings },
]

function isActive(pathname, href) {
  return href === "/dashboard" ? pathname === href : pathname === href || pathname.startsWith(href + "/")
}

export function DashboardShell({ children }) {
  const pathname = usePathname()

  return (
    <div className="min-h-dvh lg:grid lg:grid-cols-[240px_1fr]">
      {/* Desktop sidebar */}
      <aside className="sticky top-0 hidden h-dvh flex-col border-r border-n-100 bg-n-0 px-3 py-5 lg:flex">
        <Logo href="/dashboard" className="px-3" />
        <nav aria-label="Dashboard" className="mt-8">
          <ul className="space-y-1">
            {nav.map(({ href, label, icon: Icon }) => {
              const active = isActive(pathname, href)
              return (
                <li key={href}>
                  <Link
                    href={href}
                    aria-current={active ? "page" : undefined}
                    className={cn(
                      "flex h-10 items-center gap-3 rounded-sm px-3 text-ui font-medium transition-colors",
                      active ? "bg-n-900 text-white" : "text-n-700 hover:bg-n-50 hover:text-n-900"
                    )}
                  >
                    <Icon strokeWidth={1.75} className="size-5" aria-hidden="true" />
                    {label}
                  </Link>
                </li>
              )
            })}
          </ul>
        </nav>
        <div className="mt-auto flex items-center gap-3 border-t border-n-100 px-3 pt-4">
          <UserButton showName />
        </div>
      </aside>

      {/* Mobile top bar */}
      <header className="sticky top-0 z-20 flex h-14 items-center justify-between border-b border-n-100 bg-n-0 px-4 lg:hidden">
        <Logo href="/dashboard" />
        <UserButton />
      </header>

      <main id="main" className="min-w-0 px-4 pt-6 pb-[calc(88px+env(safe-area-inset-bottom))] md:px-8 lg:pt-10 lg:pb-16">
        <div className="mx-auto max-w-[1040px]">{children}</div>
      </main>

      {/* Mobile bottom tabs */}
      <nav aria-label="Dashboard" className="fixed inset-x-0 bottom-0 z-20 border-t border-n-100 bg-n-0 pb-[env(safe-area-inset-bottom)] lg:hidden">
        <ul className="grid grid-cols-4">
          {nav.map(({ href, label, icon: Icon }) => {
            const active = isActive(pathname, href)
            return (
              <li key={href}>
                <Link
                  href={href}
                  aria-current={active ? "page" : undefined}
                  className={cn(
                    "flex h-14 flex-col items-center justify-center gap-0.5 text-caption font-medium",
                    active ? "text-brand" : "text-n-500"
                  )}
                >
                  <Icon strokeWidth={1.75} className="size-5" aria-hidden="true" />
                  {label}
                </Link>
              </li>
            )
          })}
        </ul>
      </nav>
    </div>
  )
}
