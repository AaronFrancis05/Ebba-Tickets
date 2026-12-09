"use client"

import { useEffect, useState, useTransition } from "react"
import { useRouter } from "next/navigation"
import { Check, Copy, ExternalLink, Globe, Lock } from "lucide-react"

import { Button } from "@/components/ui/button"
import { setEventStatus } from "@/app/(dashboard)/events/actions"

const ICON = { strokeWidth: 1.75, "aria-hidden": true }

/**
 * Publish / unpublish an event and share its public link.
 * Drafts can't be seen by guests; published events are open at /e/[slug].
 */
export function PublishPanel({ eventId, slug, status, started }) {
  const router = useRouter()
  const [pending, startTransition] = useTransition()
  const [error, setError] = useState(null)
  const [confirming, setConfirming] = useState(false)
  const [copied, setCopied] = useState(false)
  const [origin, setOrigin] = useState("")

  const path = `/e/${slug}`
  const url = `${origin}${path}`
  const published = status === "published"

  useEffect(() => setOrigin(window.location.origin), [])

  useEffect(() => {
    if (!copied) return
    const t = setTimeout(() => setCopied(false), 2000)
    return () => clearTimeout(t)
  }, [copied])

  function change(next) {
    setError(null)
    startTransition(async () => {
      try {
        const res = await setEventStatus(eventId, next)
        if (res?.error) setError(res.error)
      } catch {
        // The request failed in transit (e.g. connection lost). The change may or may not
        // have been saved, so reload the event to show its real status.
        setError("We couldn't reach the server. Check your connection and try again.")
        router.refresh()
      }
      setConfirming(false)
    })
  }

  async function copy() {
    try {
      await navigator.clipboard.writeText(url)
      setCopied(true)
    } catch {
      // Clipboard can be blocked (insecure context, permissions): select the text instead.
      document.getElementById("public-link")?.select()
    }
  }

  return (
    <section aria-labelledby="publish-heading" className="mt-8 rounded-md border border-n-100 bg-n-0 p-5">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div className="flex min-w-0 items-start gap-3">
          <span className={`mt-0.5 flex size-9 shrink-0 items-center justify-center rounded-sm ${published ? "bg-signal text-on-signal" : "bg-n-50 text-n-700"}`}>
            {published ? <Globe {...ICON} className="size-[18px]" /> : <Lock {...ICON} className="size-[18px]" />}
          </span>
          <div className="min-w-0">
            <h2 id="publish-heading" className="text-ui font-semibold text-n-900">
              {published ? "Live: guests can open this event" : "Draft: only you can see this event"}
            </h2>
            <p className="mt-1 text-ui text-n-500">
              {published
                ? "Share the link below. Anyone with it can see the event and its ticket types."
                : started
                  ? "This event has already started, so it can't be published."
                  : "Publish it to get a link you can share with guests. You can unpublish at any time."}
            </p>
          </div>
        </div>

        {!published && (
          <Button onClick={() => change("published")} disabled={pending || started} className="shrink-0">
            {pending ? "Publishing…" : "Publish event"}
          </Button>
        )}
      </div>

      {published && (
        <div className="mt-5 border-t border-n-100 pt-5">
          <label htmlFor="public-link" className="text-caption font-medium text-n-700">
            Public link
          </label>
          <div className="mt-2 flex flex-col gap-2 sm:flex-row">
            <input
              id="public-link"
              readOnly
              value={origin ? url : path}
              onFocus={(e) => e.target.select()}
              className="h-11 min-w-0 flex-1 rounded-sm border border-n-200 bg-n-25 px-3 font-mono text-[16px] text-n-900 lg:text-ui"
            />
            <div className="flex gap-2">
              <Button variant="secondary" onClick={copy} className="flex-1 sm:flex-none" aria-live="polite">
                {copied ? <Check {...ICON} /> : <Copy {...ICON} />}
                {copied ? "Copied" : "Copy link"}
              </Button>
              <Button asChild variant="secondary" className="flex-1 sm:flex-none">
                <a href={path} target="_blank" rel="noopener">
                  <ExternalLink {...ICON} />
                  Open page
                </a>
              </Button>
            </div>
          </div>

          <div className="mt-5 flex flex-wrap items-center gap-3">
            {confirming ? (
              <>
                <p className="text-ui text-n-700">Guests with the link will see that the event isn&apos;t available.</p>
                <div className="flex gap-2">
                  <Button variant="destructive" size="sm" onClick={() => change("draft")} disabled={pending}>
                    {pending ? "Unpublishing…" : "Unpublish"}
                  </Button>
                  <Button variant="ghost" size="sm" onClick={() => setConfirming(false)} disabled={pending}>
                    Keep it live
                  </Button>
                </div>
              </>
            ) : (
              <Button variant="ghost" size="sm" onClick={() => setConfirming(true)} className="-ml-3.5">
                Unpublish
              </Button>
            )}
          </div>
        </div>
      )}

      {error && (
        <p role="alert" className="mt-4 rounded-sm bg-n-50 px-3 py-2 text-ui text-danger">
          {error}
        </p>
      )}
    </section>
  )
}
