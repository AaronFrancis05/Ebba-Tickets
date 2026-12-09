"use client"

import { RotateCw } from "lucide-react"

import { Button } from "@/components/ui/button"

export default function EventError({ reset }) {
  return (
    <div className="flex min-h-dvh flex-col justify-center bg-ink-950 px-5 py-20 text-ink-50 md:px-8">
      <div className="mx-auto w-full max-w-[1120px]">
        <h1 className="poster text-display">We couldn&apos;t load this event</h1>
        <p className="mt-4 max-w-[52ch] text-body text-ink-300">
          This is usually a short connection problem. Check your internet connection and try again.
        </p>
        <Button variant="signal" className="mt-8" onClick={() => reset()}>
          <RotateCw strokeWidth={1.75} aria-hidden="true" />
          Try again
        </Button>
      </div>
    </div>
  )
}
