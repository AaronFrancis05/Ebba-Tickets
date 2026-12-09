"use client"

import { useTransition } from "react"
import { useRouter } from "next/navigation"
import { RotateCw } from "lucide-react"

import { Button } from "@/components/ui/button"

export default function TicketError({ reset }) {
  const router = useRouter()
  const [pending, startTransition] = useTransition()

  // reset() alone only re-renders the boundary; refresh() fetches the page again from the server.
  function retry() {
    startTransition(() => {
      router.refresh()
      reset()
    })
  }

  return (
    <div className="flex min-h-dvh flex-col justify-center bg-ink-950 px-5 py-20 text-ink-50 md:px-8">
      <div className="mx-auto w-full max-w-[1120px]">
        <h1 className="poster text-display">We couldn&apos;t load your ticket</h1>
        <p className="mt-4 max-w-[52ch] text-body text-ink-300">
          This is usually a short connection problem. Check your internet connection and try again.
        </p>
        <Button variant="signal" className="mt-8" onClick={retry} disabled={pending}>
          <RotateCw strokeWidth={1.75} aria-hidden="true" />
          {pending ? "Trying again…" : "Try again"}
        </Button>
      </div>
    </div>
  )
}
