"use client"

import { useEffect, useRef, useState, useTransition } from "react"
import { Link2, MessageCircle } from "lucide-react"

import { Button } from "@/components/ui/button"
import { CopyLink } from "@/components/dashboard/guest-list"
import { createGateLink, switchOffGateLink } from "@/app/(dashboard)/events/actions"

const ICON = { strokeWidth: 1.75, "aria-hidden": true }
const field =
  "block h-11 w-full rounded-sm border border-n-200 bg-n-0 px-3 text-[16px] text-n-900 transition-colors placeholder:text-n-500 hover:border-n-400 focus-visible:border-n-900 focus-visible:outline-2 focus-visible:outline-offset-0 focus-visible:outline-signal lg:text-ui"

function whatsappHref(eventName, url) {
  const text = `Here is your gate scanner for ${eventName}: ${url}\nOpen it on your phone and allow the camera. It only checks in tickets for this event. Please don't share it.`
  return `https://wa.me/?text=${encodeURIComponent(text)}`
}

function ConfirmSwitchOff({ eventId, link, onError, onDone }) {
  const [pending, startTransition] = useTransition()
  return (
    <span className="flex flex-wrap items-center gap-2" role="group" aria-label={`Switch off ${link.label}?`}>
      <span className="w-full text-caption text-n-700 sm:w-auto">The link stops working straight away.</span>
      <Button
        size="sm"
        variant="destructive"
        disabled={pending}
        onClick={() =>
          startTransition(async () => {
            try {
              const res = await switchOffGateLink(eventId, link.id)
              if (res?.error) onError(res.error)
            } catch {
              onError("We couldn't reach the server. Check your connection and try again.")
            }
            onDone()
          })
        }
      >
        {pending ? "Switching off…" : "Switch off"}
      </Button>
      <Button size="sm" variant="secondary" disabled={pending} onClick={onDone} autoFocus>
        Cancel
      </Button>
    </span>
  )
}

/**
 * Scanner links for gate staff: one per helper, scoped to this event, switchable off.
 * `scans` maps link id → how many guests that link checked in.
 */
export function GateLinks({ eventId, eventName, ended, links, scans }) {
  const [origin, setOrigin] = useState("")
  const [label, setLabel] = useState("")
  const [error, setError] = useState(null)
  const [added, setAdded] = useState(null) // { label, token }
  const [confirmId, setConfirmId] = useState(null)
  const [pending, startTransition] = useTransition()
  const inputRef = useRef(null)

  useEffect(() => setOrigin(window.location.origin), [])
  const url = (token) => `${origin}/g/${token}`

  const active = links.filter((l) => !l.revoked_at && !ended)
  const stopped = links.filter((l) => l.revoked_at || ended)

  function submit(e) {
    e.preventDefault()
    setError(null)
    if (!label.trim()) {
      setError("Enter who this link is for, like \"Main gate – Moses\".")
      inputRef.current?.focus()
      return
    }
    startTransition(async () => {
      try {
        const res = await createGateLink(eventId, label)
        if (res?.error) {
          setError(res.error)
          return
        }
        setAdded({ label: label.trim(), token: res.token })
        setLabel("")
      } catch {
        setError("We couldn't reach the server. Check your connection and try again.")
      }
    })
  }

  return (
    <section aria-labelledby="gate-heading" className="mt-10">
      <h2 id="gate-heading" className="text-h3 font-semibold text-n-900">Gate staff</h2>
      <p className="mt-1 max-w-[62ch] text-ui text-n-500">
        Give each helper their own scanner link, so you don&apos;t have to hand over your phone. A link only checks in
        tickets for this event, and can&apos;t see the guest list. Switch it off any time; it also stops working 2 days
        after the event starts.
      </p>

      {!ended && (
        <form onSubmit={submit} noValidate className="mt-4 grid gap-3 rounded-md border border-n-100 bg-n-0 p-4 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-end">
          <div>
            <label htmlFor="gate-label" className="text-caption font-medium text-n-700">Who is it for?</label>
            <input
              ref={inputRef}
              id="gate-label"
              value={label}
              onChange={(e) => setLabel(e.target.value)}
              autoComplete="off"
              maxLength={60}
              placeholder="e.g. Main gate – Moses"
              aria-invalid={error ? "true" : undefined}
              aria-describedby={error ? "gate-error" : undefined}
              className={`mt-1.5 ${field}`}
            />
          </div>
          <Button type="submit" disabled={pending}>
            <Link2 {...ICON} />
            {pending ? "Creating…" : "Create scanner link"}
          </Button>
          {error && (
            <p id="gate-error" role="alert" className="text-ui text-danger sm:col-span-2">{error}</p>
          )}
        </form>
      )}

      {added && (
        <div role="status" className="mt-3 flex flex-col gap-3 rounded-md border border-n-100 bg-brand-tint p-4 sm:flex-row sm:items-center sm:justify-between">
          <p className="text-ui text-n-900">
            Scanner link for <span className="font-semibold">{added.label}</span> is ready. Send it to them.
          </p>
          <div className="flex gap-2">
            <CopyLink url={url(added.token)} />
            <Button asChild size="sm">
              <a href={whatsappHref(eventName, url(added.token))} target="_blank" rel="noopener noreferrer">
                <MessageCircle {...ICON} />
                WhatsApp
              </a>
            </Button>
          </div>
        </div>
      )}

      {links.length === 0 ? (
        <p className="mt-4 rounded-md border border-dashed border-n-200 px-4 py-6 text-center text-ui text-n-500">
          {ended ? "No scanner links were made for this event." : "No scanner links yet. Make one for each person working the gate."}
        </p>
      ) : (
        <ul className="mt-4 divide-y divide-n-100 overflow-hidden rounded-md border border-n-100 bg-n-0">
          {[...active, ...stopped].map((l) => {
            const on = !l.revoked_at && !ended
            const n = scans[l.id] ?? 0
            return (
              <li key={l.id} className="flex flex-col gap-3 px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
                <div className="min-w-0">
                  <p className={`font-medium [overflow-wrap:anywhere] ${on ? "text-n-900" : "text-n-500"}`}>{l.label}</p>
                  <p className="text-caption text-n-500">
                    {on ? "Active" : l.revoked_at ? "Switched off" : "Expired"} · {n} {n === 1 ? "guest" : "guests"} checked in
                  </p>
                </div>
                {on && confirmId === l.id && (
                  <ConfirmSwitchOff eventId={eventId} link={l} onError={setError} onDone={() => setConfirmId(null)} />
                )}
                {on && confirmId !== l.id && (
                  <div className="flex shrink-0 flex-wrap gap-2">
                    <CopyLink url={url(l.token)} />
                    <Button asChild variant="secondary" size="sm">
                      <a href={whatsappHref(eventName, url(l.token))} target="_blank" rel="noopener noreferrer" aria-label={`Send ${l.label}'s scanner link on WhatsApp`}>
                        <MessageCircle {...ICON} />
                        WhatsApp
                      </a>
                    </Button>
                    <Button variant="secondary" size="sm" onClick={() => setConfirmId(l.id)} aria-label={`Switch off ${l.label}`}>
                      Switch off
                    </Button>
                  </div>
                )}
              </li>
            )
          })}
        </ul>
      )}
    </section>
  )
}
