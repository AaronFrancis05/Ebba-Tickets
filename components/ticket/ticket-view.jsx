"use client"

import { useEffect, useState } from "react"
import QRCode from "qrcode"
import { CircleCheck } from "lucide-react"

import { codeFor, WINDOW_MS } from "@/lib/ticket-code"
import { formatEventDate, formatEventTime, formatUGX } from "@/lib/format"

/**
 * A guest's ticket with its live QR code. The code is computed on the phone every
 * 30 seconds, so it keeps working with a weak signal at the gate. `serverNow` corrects
 * for a phone whose clock is wrong.
 */
export function TicketView({ ticket }) {
  const [offset, setOffset] = useState(0)
  const [now, setNow] = useState(null)
  const [code, setCode] = useState(null) // { payload, short, svg, windowIndex }
  const [cryptoMissing, setCryptoMissing] = useState(false)
  const [offline, setOffline] = useState(false)

  useEffect(() => {
    // A copy saved on the phone carries the server time from when it was saved, so it
    // can't correct the phone's clock: use the correction remembered from the last visit online.
    const savedCopy = Boolean(document.querySelector('meta[name="ebba-offline"]'))
    setOffline(savedCopy)
    let correction = 0
    try {
      if (savedCopy) {
        const kept = Number(localStorage.getItem("ebba:clock-offset"))
        correction = Number.isFinite(kept) ? kept : 0
      } else {
        correction = Date.parse(ticket.server_now) - Date.now()
        localStorage.setItem("ebba:clock-offset", String(correction))
      }
    } catch {
      correction = savedCopy ? 0 : Date.parse(ticket.server_now) - Date.now()
    }
    setOffset(correction)
    setNow(Date.now())
    const id = setInterval(() => setNow(Date.now()), 1000)
    return () => clearInterval(id)
  }, [ticket.server_now])

  const serverTime = now === null ? null : now + offset
  const windowIndex = serverTime === null ? null : Math.floor(serverTime / WINDOW_MS)
  const remaining = serverTime === null ? 30 : Math.ceil((WINDOW_MS - (serverTime % WINDOW_MS)) / 1000)

  useEffect(() => {
    if (windowIndex === null) return
    if (!globalThis.crypto?.subtle) {
      setCryptoMissing(true)
      return
    }
    let cancelled = false
    ;(async () => {
      const { payload, short } = await codeFor(ticket.id, ticket.secret, windowIndex)
      const svg = await QRCode.toString(payload, {
        type: "svg",
        margin: 0,
        errorCorrectionLevel: "M",
        color: { dark: "#0a0a0a", light: "#ffffff" },
      })
      if (!cancelled) setCode({ payload, short, svg, windowIndex })
    })()
    return () => {
      cancelled = true
    }
  }, [windowIndex, ticket.id, ticket.secret])

  const checkedIn = Boolean(ticket.checked_in_at)
  const free = ticket.source === "guest_list" || ticket.price_ugx === 0
  const badge = ticket.source === "guest_list" ? "Guest list" : free ? "Free" : "Paid"

  return (
    <figure className="mx-auto w-full max-w-[380px]">
      {checkedIn && (
        <p className="mb-4 flex items-center gap-2 rounded-md bg-ink-50 px-4 py-3 text-ui font-medium text-ink-950">
          <CircleCheck strokeWidth={1.75} className="size-5 shrink-0" aria-hidden="true" />
          Checked in {formatEventDate(ticket.checked_in_at).split(", ")[0]} at {formatEventTime(ticket.checked_in_at)}
        </p>
      )}

      <div className="[filter:drop-shadow(0_24px_40px_rgb(0_0_0/0.35))]">
        <div className="ticket-top rounded-t-lg bg-n-0 px-6 pt-5 pb-6">
          <div className="flex items-center justify-between gap-3">
            <span className="rounded-sm bg-signal px-2 py-0.5 text-caption font-medium text-on-signal">{badge}</span>
            <span className="truncate font-mono text-caption text-n-500">{ticket.ticket_type}</span>
          </div>
          <h1 className="poster mt-4 text-[40px] leading-[0.95] text-n-900 [overflow-wrap:anywhere]">{ticket.event_name}</h1>
          <dl className="mt-4 grid grid-cols-2 gap-x-4 gap-y-3 text-ui">
            <div>
              <dt className="text-caption text-n-500">When</dt>
              <dd className="font-medium text-n-900">{formatEventDate(ticket.starts_at)}</dd>
            </div>
            <div className="min-w-0">
              <dt className="text-caption text-n-500">Where</dt>
              <dd className="font-medium text-n-900 [overflow-wrap:anywhere]">{ticket.venue}</dd>
            </div>
            <div className="min-w-0">
              <dt className="text-caption text-n-500">Holder</dt>
              <dd className="font-medium text-n-900 [overflow-wrap:anywhere]">{ticket.holder_name}</dd>
            </div>
            <div>
              <dt className="text-caption text-n-500">{free ? "Price" : "Paid"}</dt>
              <dd className="font-mono font-medium text-n-900 tabular">
                {free ? "Free" : formatUGX(ticket.price_ugx)}
              </dd>
            </div>
          </dl>
        </div>

        <div className="ticket-bottom rounded-b-lg bg-n-0 px-6 pt-6 pb-6">
          <div className="-mt-6 mb-6 border-t-2 border-dashed border-n-100" aria-hidden="true" />
          {cryptoMissing ? (
            <p className="text-ui text-n-700">
              This browser can&apos;t show the live code. Open the ticket link in Chrome or Safari.
            </p>
          ) : (
            <div className="flex flex-col items-center gap-5">
              <div
                role="img"
                aria-label="Ticket QR code. It changes every 30 seconds."
                className="size-[220px] max-w-full"
              >
                {code ? (
                  <div key={code.windowIndex} className="size-full animate-in fade-in duration-200 [&>svg]:size-full" dangerouslySetInnerHTML={{ __html: code.svg }} />
                ) : (
                  <div className="size-full rounded-sm bg-n-50" />
                )}
              </div>
              <div className="w-full">
                <div className="flex items-baseline justify-between gap-3">
                  <p className="flex items-center gap-1.5 text-caption font-medium text-n-900">
                    <span aria-hidden="true" className="size-2 rounded-full bg-signal" />
                    Live code
                  </p>
                  <p className="font-mono text-h3 font-medium tracking-[0.08em] text-n-900 tabular">
                    <span className="sr-only">Ticket code </span>
                    {code?.short ?? "·······"}
                  </p>
                </div>
                <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-n-100" aria-hidden="true">
                  <div
                    className="h-full origin-left bg-signal transition-transform duration-1000 ease-linear"
                    style={{ transform: `scaleX(${remaining / 30})` }}
                  />
                </div>
                <p className="mt-2 text-caption text-n-500 tabular">New code in {remaining}s</p>
              </div>
            </div>
          )}
        </div>
      </div>
      {offline && (
        <p className="mt-4 text-center text-caption text-ink-300">
          Opened without data from this phone. The code still works; check-in status updates when you&apos;re back online.
        </p>
      )}
      <figcaption className="mt-5 text-center text-caption text-ink-300">
        Show this screen at the gate with your brightness turned up. Screenshots won&apos;t scan.
      </figcaption>
    </figure>
  )
}
