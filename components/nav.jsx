"use client"

import { useEffect, useState } from "react"
import Link from "next/link"
import { Menu, X } from "lucide-react"
import { SignedIn, SignedOut, SignInButton, UserButton } from "@clerk/nextjs"

import { Logo } from "@/components/logo"
import { Button } from "@/components/ui/button"

const links = [
  { href: "#how-it-works", label: "How it works" },
  { href: "#organizers", label: "For organizers" },
  { href: "#pricing", label: "Pricing" },
  { href: "#faq", label: "FAQ" },
]

export default function Nav() {
  const [open, setOpen] = useState(false)

  // Close the mobile menu when the desktop nav takes over, releasing the scroll lock.
  useEffect(() => {
    const mq = window.matchMedia("(min-width: 768px)")
    const onChange = (e) => e.matches && setOpen(false)
    mq.addEventListener("change", onChange)
    return () => mq.removeEventListener("change", onChange)
  }, [])

  useEffect(() => {
    if (!open) return
    const onKey = (e) => e.key === "Escape" && setOpen(false)
    document.addEventListener("keydown", onKey)
    document.body.style.overflow = "hidden"
    return () => {
      document.removeEventListener("keydown", onKey)
      document.body.style.overflow = ""
    }
  }, [open])

  return (
    <header className="sticky top-0 z-30 border-b border-n-100 bg-n-25">
      <nav aria-label="Main" className="mx-auto flex h-16 max-w-[1120px] items-center justify-between gap-6 px-5 md:px-8">
        <Logo />

        <ul className="hidden items-center gap-1 md:flex">
          {links.map((l) => (
            <li key={l.href}>
              <a href={l.href} className="rounded-sm px-3 py-2 text-ui text-n-700 transition-colors hover:bg-n-50 hover:text-n-900">
                {l.label}
              </a>
            </li>
          ))}
        </ul>

        <div className="hidden items-center gap-3 md:flex">
          <SignedOut>
            <SignInButton>
              <Button variant="ghost" size="sm">Sign in</Button>
            </SignInButton>
            <Button asChild size="sm">
              <Link href="/sign-up">Start selling</Link>
            </Button>
          </SignedOut>
          <SignedIn>
            <Button asChild variant="secondary" size="sm">
              <Link href="/dashboard">Dashboard</Link>
            </Button>
            <UserButton />
          </SignedIn>
        </div>

        <Button
          variant="ghost"
          size="icon"
          className="md:hidden -mr-2"
          aria-label={open ? "Close menu" : "Open menu"}
          aria-expanded={open}
          aria-controls="mobile-menu"
          onClick={() => setOpen((v) => !v)}
        >
          {open ? <X strokeWidth={1.75} className="size-5" /> : <Menu strokeWidth={1.75} className="size-5" />}
        </Button>
      </nav>

      {open && (
        <div id="mobile-menu" className="fixed inset-x-0 top-16 bottom-0 z-30 overflow-y-auto border-t border-n-100 bg-n-25 px-5 pb-[max(24px,env(safe-area-inset-bottom))] pt-2 md:hidden animate-in fade-in slide-in-from-top-2 duration-200">
          <ul className="divide-y divide-n-100">
            {links.map((l) => (
              <li key={l.href}>
                <a href={l.href} onClick={() => setOpen(false)} className="flex h-14 items-center text-body font-medium text-n-900">
                  {l.label}
                </a>
              </li>
            ))}
          </ul>
          <div className="mt-6 grid gap-3">
            <SignedOut>
              <Button asChild size="lg">
                <Link href="/sign-up" onClick={() => setOpen(false)}>Start selling</Link>
              </Button>
              <SignInButton>
                <Button variant="secondary" size="lg">Sign in</Button>
              </SignInButton>
            </SignedOut>
            <SignedIn>
              <Button asChild size="lg">
                <Link href="/dashboard" onClick={() => setOpen(false)}>Go to dashboard</Link>
              </Button>
            </SignedIn>
          </div>
        </div>
      )}
    </header>
  )
}
