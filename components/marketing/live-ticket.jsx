"use client"

import { useEffect, useState } from "react"
import QRCode from "qrcode"

const WINDOW_MS = 30_000
const RING = 2 * Math.PI * 15 // r = 15

function codeFor(windowIndex) {
  // Short, human-checkable code that changes with each 30 s window.
  const n = (windowIndex * 2654435761) >>> 0
  return n.toString(36).toUpperCase().padStart(7, "0").slice(-7)
}

/**
 * Signature element (DESIGN.md): a sample ticket whose QR really regenerates
 * every 30 seconds. Rendered client-side only to avoid hydration mismatches.
 */
export function LiveTicket() {
  const [now, setNow] = useState(null)
  const [svg, setSvg] = useState("")

  const windowIndex = now ? Math.floor(now / WINDOW_MS) : null
  const remaining = now ? Math.ceil((WINDOW_MS - (now % WINDOW_MS)) / 1000) : 30
  const code = windowIndex !== null ? codeFor(windowIndex) : "———————"

  useEffect(() => {
    setNow(Date.now())
    const id = setInterval(() => setNow(Date.now()), 1000)
    return () => clearInterval(id)
  }, [])

  useEffect(() => {
    if (windowIndex === null) return
    let cancelled = false
    QRCode.toString(`EBBA-SAMPLE-${codeFor(windowIndex)}`, {
      type: "svg",
      margin: 0,
      errorCorrectionLevel: "M",
      color: { dark: "#151a18", light: "#ffffff" },
    }).then((s) => !cancelled && setSvg(s))
    return () => {
      cancelled = true
    }
  }, [windowIndex])

  return (
    <figure className="relative mx-auto w-full max-w-[340px]">
      <div className="relative rounded-lg border border-n-100 bg-n-0 shadow-2">
        {/* Event details */}
        <div className="px-6 pt-5 pb-6">
          <div className="flex items-center justify-between">
            <span className="rounded-sm bg-brand-tint px-2 py-0.5 text-caption font-medium text-brand">
              Sample ticket
            </span>
            <span className="font-mono text-caption text-n-500">Regular · 1 of 2</span>
          </div>
          <p className="mt-4 font-display text-h2 font-bold leading-tight text-n-900">
            Friday Live on the Rooftop
          </p>
          <dl className="mt-4 grid grid-cols-2 gap-x-4 gap-y-3 text-ui">
            <div>
              <dt className="text-caption text-n-500">When</dt>
              <dd className="font-medium text-n-900">Fri 14 Mar, 8 pm</dd>
            </div>
            <div>
              <dt className="text-caption text-n-500">Where</dt>
              <dd className="font-medium text-n-900">Kololo, Kampala</dd>
            </div>
            <div>
              <dt className="text-caption text-n-500">Paid with</dt>
              <dd className="font-medium text-n-900">MTN MoMo</dd>
            </div>
            <div>
              <dt className="text-caption text-n-500">Amount</dt>
              <dd className="font-mono font-medium text-n-900 tabular">UGX 50,000</dd>
            </div>
          </dl>
        </div>

        {/* Perforation */}
        <div className="relative h-0" aria-hidden="true">
          <div className="absolute inset-x-6 border-t-2 border-dashed border-n-100" />
          <span className="absolute -left-3 -top-3 size-6 rounded-full border border-n-100 bg-n-25 [clip-path:inset(0_0_0_50%)]" />
          <span className="absolute -right-3 -top-3 size-6 rounded-full border border-n-100 bg-n-25 [clip-path:inset(0_50%_0_0)]" />
        </div>

        {/* Live QR */}
        <div className="flex items-center gap-5 px-6 pt-6 pb-6">
          <div
            role="img"
            aria-label="Sample QR code. It is replaced with a new code every 30 seconds."
            className="relative size-[132px] shrink-0"
          >
            {svg ? (
              <div
                key={windowIndex}
                className="size-full animate-in fade-in duration-200 [&>svg]:size-full"
                dangerouslySetInnerHTML={{ __html: svg }}
              />
            ) : (
              <div className="size-full rounded-sm bg-n-50" />
            )}
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <svg width="36" height="36" viewBox="0 0 36 36" className="-rotate-90" aria-hidden="true">
                <circle cx="18" cy="18" r="15" fill="none" stroke="var(--n-100)" strokeWidth="3" />
                <circle
                  cx="18"
                  cy="18"
                  r="15"
                  fill="none"
                  stroke="var(--brand)"
                  strokeWidth="3"
                  strokeLinecap="round"
                  strokeDasharray={RING}
                  strokeDashoffset={RING * (1 - remaining / 30)}
                  className="transition-[stroke-dashoffset] duration-1000 ease-linear"
                />
              </svg>
              <span className="font-mono text-h3 font-medium text-n-900 tabular" aria-hidden="true">
                0:{String(remaining).padStart(2, "0")}
              </span>
            </div>
            <p className="mt-2 text-caption text-n-500">New code in {remaining}s</p>
            <p className="mt-3 font-mono text-caption text-n-700">
              <span className="sr-only">Ticket code </span>
              {code}
            </p>
          </div>
        </div>
      </div>
      <figcaption className="mt-4 text-center text-caption text-n-500">
        This code changes every 30 seconds. A screenshot taken now won&apos;t scan later.
      </figcaption>
    </figure>
  )
}
