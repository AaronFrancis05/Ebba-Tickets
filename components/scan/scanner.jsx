"use client"

import { useCallback, useEffect, useRef, useState } from "react"
import Link from "next/link"
import { CameraOff, CircleAlert, CircleCheck, CircleX, Keyboard, ScanLine, X } from "lucide-react"

import { Button } from "@/components/ui/button"
import { formatEventTime } from "@/lib/format"
import { cn } from "@/lib/utils"

const ICON = { strokeWidth: 1.75, "aria-hidden": true }
const SCAN_EVERY_MS = 180
// A ticket held under the camera keeps being seen; ignore it until it has been out of view this long.
const SAME_TICKET_PAUSE_MS = 6000
const VALID_AUTO_DISMISS_MS = 2500
// Other gates are scanning too: keep the header count fresh.
const COUNTS_EVERY_MS = 20_000

function ago(seconds) {
  if (seconds < 60) return "less than a minute ago"
  const m = Math.round(seconds / 60)
  return m < 60 ? `${m} min ago` : `${Math.round(m / 60)} h ago`
}

/** What the gate sees for each check-in result. Orange = let them in; ink = stop. */
function describe(r) {
  switch (r.result) {
    case "valid":
      return { tone: "go", icon: CircleCheck, status: "Valid", action: "Let them in", rows: [["Holder", r.holder_name], ["Ticket", r.ticket_type]] }
    case "already":
      return {
        tone: "stop", icon: CircleAlert, status: "Already in", action: "This ticket was already used",
        rows: [["Checked in", formatEventTime(r.checked_in_at)], ["By", r.checked_in_by], ["Holder", r.holder_name], ["Ticket", r.ticket_type], ["Next step", "Ask a supervisor before letting them in"]],
      }
    case "expired":
      return {
        tone: "stop", icon: CircleX, status: "Not valid", action: "Ask for the live ticket",
        rows: [["Reason", `Code expired ${ago(r.expired_seconds)}`], ["Usually", "A screenshot or a forwarded photo"], ["Next step", "Guest opens their ticket link, scan again"]],
      }
    case "other_event":
      return { tone: "stop", icon: CircleX, status: "Wrong event", action: "This ticket is for another event", rows: [["Ticket for", r.event_name]] }
    case "error":
      return {
        tone: "stop", icon: CircleAlert, status: "Couldn't check", action: r.message ?? "No connection to the server",
        rows: [["Next step", "Check the signal and scan again"]],
      }
    default:
      return r.manual
        ? { tone: "stop", icon: CircleX, status: "Not valid", action: "Code not recognised", rows: [["Next step", "Check the 7 characters, or scan the QR code instead"]] }
        : { tone: "stop", icon: CircleX, status: "Not valid", action: "Not a ticket for this event", rows: [["Next step", "Ask the guest to open their ticket link"]] }
  }
}

/**
 * Full-screen gate scanner. `onCheck(code)` and `onCounts()` are server actions already
 * bound to the event (organizer) or to a gate link (gate staff).
 */
export function Scanner({ eventName, subtitle = "Gate scanner", closeHref, onCheck, onCounts }) {
  const videoRef = useRef(null)
  const canvasRef = useRef(null)
  const busyRef = useRef(false)
  const lastRef = useRef({ code: "", at: 0 })
  const [camera, setCamera] = useState("starting") // starting | running | denied | unavailable
  const [result, setResult] = useState(null)
  const [busy, setBusy] = useState(false)
  const [manual, setManual] = useState(false)
  const [typed, setTyped] = useState("")
  const [counts, setCounts] = useState(null)

  const refreshCounts = useCallback(() => {
    onCounts().then((c) => c && setCounts(c)).catch(() => {})
  }, [onCounts])

  useEffect(() => {
    refreshCounts()
    const id = setInterval(() => !document.hidden && refreshCounts(), COUNTS_EVERY_MS)
    return () => clearInterval(id)
  }, [refreshCounts])

  const submit = useCallback(
    async (code) => {
      if (busyRef.current) return
      busyRef.current = true
      setBusy(true)
      let r
      try {
        r = await onCheck(code)
      } catch {
        r = { result: "error" }
      }
      busyRef.current = false
      setBusy(false)
      setResult({ ...r, at: Date.now() })
      navigator.vibrate?.(r.result === "valid" ? 80 : [70, 50, 70])
      if (r.result === "valid") refreshCounts()
    },
    [onCheck, refreshCounts]
  )

  // Camera + QR decoding loop. Pauses while a result is on screen or the tab is hidden.
  useEffect(() => {
    let stream
    let timer
    let stopped = false
    let jsQR

    async function start() {
      if (!navigator.mediaDevices?.getUserMedia) {
        setCamera("unavailable")
        return
      }
      try {
        stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: { ideal: "environment" }, width: { ideal: 1280 }, height: { ideal: 720 } },
          audio: false,
        })
      } catch (e) {
        setCamera(e?.name === "NotAllowedError" ? "denied" : "unavailable")
        return
      }
      if (stopped) return stream.getTracks().forEach((t) => t.stop())
      jsQR = (await import("jsqr")).default
      const video = videoRef.current
      video.srcObject = stream
      await video.play().catch(() => {})
      setCamera("running")
      tick()
    }

    function tick() {
      if (stopped) return
      timer = setTimeout(tick, SCAN_EVERY_MS)
      const video = videoRef.current
      const canvas = canvasRef.current
      if (!video || !canvas || busyRef.current || document.hidden || video.readyState < 2) return
      if (canvas.dataset.paused === "1") return
      const scale = Math.min(1, 640 / video.videoWidth)
      const w = Math.round(video.videoWidth * scale)
      const h = Math.round(video.videoHeight * scale)
      if (!w || !h) return
      canvas.width = w
      canvas.height = h
      const ctx = canvas.getContext("2d", { willReadFrequently: true })
      ctx.drawImage(video, 0, 0, w, h)
      const found = jsQR(ctx.getImageData(0, 0, w, h).data, w, h, { inversionAttempts: "dontInvert" })
      if (!found?.data) return
      // Key on the ticket, not the payload: the payload changes every 30 s window.
      const key = found.data.startsWith("E1.") ? found.data.split(".")[1] : found.data
      const now = Date.now()
      const seenRecently = key === lastRef.current.code && now - lastRef.current.at < SAME_TICKET_PAUSE_MS
      lastRef.current = { code: key, at: now }
      if (!seenRecently) submit(found.data)
    }

    start()
    return () => {
      stopped = true
      clearTimeout(timer)
      stream?.getTracks().forEach((t) => t.stop())
    }
  }, [submit])

  // Pause decoding while a result is shown; valid results clear themselves.
  useEffect(() => {
    if (canvasRef.current) canvasRef.current.dataset.paused = result ? "1" : "0"
    if (result?.result !== "valid") return
    const t = setTimeout(() => setResult(null), VALID_AUTO_DISMISS_MS)
    return () => clearTimeout(t)
  }, [result])

  const shown = result ? describe(result) : null

  return (
    <div className="night fixed inset-0 flex flex-col bg-ink-950 text-ink-50">
      {/* Header */}
      <header className="flex h-14 shrink-0 items-center gap-3 border-b border-ink-800 px-3">
        {closeHref ? (
          <Button asChild variant="outline-night" size="icon" className="size-10 border-transparent">
            <Link href={closeHref} aria-label="Close scanner">
              <X {...ICON} className="size-5" />
            </Link>
          </Button>
        ) : (
          <ScanLine {...ICON} className="ml-1.5 size-5 shrink-0 text-ink-300" />
        )}
        <div className="min-w-0 flex-1">
          <p className="truncate text-ui font-semibold">{eventName}</p>
          <p className="truncate text-caption text-ink-300">{subtitle}</p>
        </div>
        {counts && (
          <p className="shrink-0 text-right" aria-live="polite">
            <span className="font-mono text-h3 font-medium tabular">{counts.checked}</span>
            <span className="font-mono text-ui text-ink-300 tabular"> / {counts.total}</span>
            <span className="block text-caption text-ink-300">checked in</span>
          </p>
        )}
      </header>

      {/* Camera */}
      <main className="relative min-h-0 flex-1 overflow-hidden bg-black">
        <video ref={videoRef} playsInline muted autoPlay className={cn("size-full object-cover", camera !== "running" && "hidden")} />
        <canvas ref={canvasRef} className="hidden" />

        {camera === "running" && !result && (
          <div aria-hidden="true" className="pointer-events-none absolute inset-0 flex items-center justify-center">
            <div className="size-[min(70vw,320px)] rounded-lg shadow-[0_0_0_9999px_rgb(0_0_0/0.45)] ring-2 ring-ink-50/90" />
          </div>
        )}
        {camera === "running" && !result && (
          <p className="absolute inset-x-0 bottom-5 text-center text-ui font-medium text-white" aria-live="polite">
            {busy ? "Checking…" : "Point at the guest's QR code"}
          </p>
        )}

        {camera === "starting" && (
          <div className="flex size-full flex-col items-center justify-center gap-3 px-8 text-center">
            <ScanLine {...ICON} className="size-10 text-ink-300" />
            <p className="text-body">Starting the camera…</p>
            <p className="text-ui text-ink-300">Allow camera access when your phone asks.</p>
          </div>
        )}
        {(camera === "denied" || camera === "unavailable") && (
          <div className="flex size-full flex-col items-center justify-center gap-3 px-8 text-center">
            <CameraOff {...ICON} className="size-10 text-ink-300" />
            <p className="text-body font-medium">
              {camera === "denied" ? "Camera access is blocked" : "No camera available"}
            </p>
            <p className="max-w-[36ch] text-ui text-ink-300">
              {camera === "denied"
                ? "Allow camera access for this site in your browser settings, then reload. You can type codes in meanwhile."
                : "You can still check guests in by typing the 7-character code under their QR code."}
            </p>
            <Button variant="signal" className="mt-2" onClick={() => setManual(true)}>
              <Keyboard {...ICON} />
              Type a code
            </Button>
          </div>
        )}

        {/* Result */}
        {shown && (
          <section
            role="alert"
            className={cn("absolute inset-0 flex flex-col", shown.tone === "go" ? "bg-signal text-on-signal" : "bg-ink-50 text-ink-950")}
          >
            <div className="flex flex-1 flex-col justify-center px-6">
              <shown.icon {...ICON} className="size-14" />
              <p className="poster mt-6 text-[64px] leading-[0.9]">{shown.status}</p>
              <p className="mt-2 text-h3 font-semibold">{shown.action}</p>
              <dl className="mt-8 divide-y divide-current/15 border-y border-current/15 text-body">
                {shown.rows.filter(([, v]) => v).map(([k, v]) => (
                  <div key={k} className="flex justify-between gap-6 py-3">
                    <dt className="shrink-0 opacity-70">{k}</dt>
                    <dd className="text-right font-medium [overflow-wrap:anywhere]">{v}</dd>
                  </div>
                ))}
              </dl>
            </div>
            <div className="p-4 pb-[max(1rem,env(safe-area-inset-bottom))]">
              <button
                type="button"
                onClick={() => setResult(null)}
                className={cn(
                  "h-14 w-full rounded-sm text-body font-semibold",
                  shown.tone === "go" ? "bg-on-signal text-signal" : "bg-ink-950 text-ink-50"
                )}
              >
                {shown.tone === "go" ? "Scan next (automatic)" : "Scan next"}
              </button>
            </div>
          </section>
        )}
      </main>

      {/* Manual entry */}
      <footer className="shrink-0 border-t border-ink-800 p-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
        {manual ? (
          <form
            onSubmit={(e) => {
              e.preventDefault()
              const c = typed.trim()
              if (c.length === 7) {
                submit(c)
                setTyped("")
              }
            }}
            className="flex gap-2"
          >
            <label htmlFor="manual-code" className="sr-only">7-character ticket code</label>
            <input
              id="manual-code"
              autoFocus
              value={typed}
              onChange={(e) => setTyped(e.target.value.replace(/[^0-9a-fA-F]/g, "").slice(0, 7).toUpperCase())}
              inputMode="text"
              autoCapitalize="characters"
              autoComplete="off"
              spellCheck={false}
              placeholder="Code, e.g. 0X4F2KQ"
              className="h-12 min-w-0 flex-1 rounded-sm border border-ink-700 bg-ink-900 px-3 font-mono text-[18px] tracking-[0.12em] text-ink-50 placeholder:tracking-normal placeholder:text-ink-300"
            />
            <Button type="submit" variant="signal" className="h-12 disabled:bg-ink-800 disabled:text-ink-300 disabled:opacity-100" disabled={typed.length !== 7 || busy}>
              Check
            </Button>
            <Button type="button" variant="outline-night" className="h-12" onClick={() => setManual(false)}>
              Cancel
            </Button>
          </form>
        ) : (
          <Button variant="outline-night" className="h-12 w-full" onClick={() => setManual(true)}>
            <Keyboard {...ICON} />
            Type a code instead
          </Button>
        )}
      </footer>
    </div>
  )
}
