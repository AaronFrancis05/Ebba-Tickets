"use client"

import { useEffect, useState } from "react"
import { Check, Share2 } from "lucide-react"

import { Button } from "@/components/ui/button"

/** Opens the phone's share sheet when there is one; otherwise copies the link. */
export function ShareButton({ title }) {
  const [copied, setCopied] = useState(false)

  useEffect(() => {
    if (!copied) return
    const t = setTimeout(() => setCopied(false), 2000)
    return () => clearTimeout(t)
  }, [copied])

  async function share() {
    const url = window.location.href.split("?")[0]
    if (navigator.share) {
      try {
        await navigator.share({ title, url })
        return
      } catch (e) {
        if (e?.name === "AbortError") return // the guest closed the share sheet
      }
    }
    try {
      await navigator.clipboard.writeText(url)
      setCopied(true)
    } catch {
      window.prompt("Copy this link", url)
    }
  }

  return (
    <Button variant="outline-night" onClick={share} aria-live="polite">
      {copied ? <Check strokeWidth={1.75} aria-hidden="true" /> : <Share2 strokeWidth={1.75} aria-hidden="true" />}
      {copied ? "Link copied" : "Share"}
    </Button>
  )
}
