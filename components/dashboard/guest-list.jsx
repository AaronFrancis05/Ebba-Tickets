"use client"

import { useEffect, useRef, useState, useTransition } from "react"
import { Check, Copy, MessageCircle, UserPlus } from "lucide-react"

import { Button } from "@/components/ui/button"
import { addGuest } from "@/app/(dashboard)/events/actions"
import { formatEventDate, formatEventTime } from "@/lib/format"

const ICON = { strokeWidth: 1.75, "aria-hidden": true }
const field =
  "block h-11 w-full rounded-sm border border-n-200 bg-n-0 px-3 text-[16px] text-n-900 transition-colors placeholder:text-n-500 hover:border-n-400 focus-visible:border-n-900 focus-visible:outline-2 focus-visible:outline-offset-0 focus-visible:outline-signal lg:text-ui"

function whatsappHref(name, eventName, url) {
  const text = `Hi ${name}, here is your ticket for ${eventName}: ${url}\nOpen it at the gate. The QR code changes every 30 seconds, so a screenshot won't work.`
  return `https://wa.me/?text=${encodeURIComponent(text)}`
}

function CopyLink({ url, label = "Copy link" }) {
  const [copied, setCopied] = useState(false)
  useEffect(() => {
    if (!copied) return
    const t = setTimeout(() => setCopied(false), 2000)
    return () => clearTimeout(t)
  }, [copied])
  return (
    <Button
      variant="secondary"
      size="sm"
      aria-live="polite"
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(url)
          setCopied(true)
        } catch {
          window.prompt("Copy this ticket link", url)
        }
      }}
    >
      {copied ? <Check {...ICON} /> : <Copy {...ICON} />}
      {copied ? "Copied" : label}
    </Button>
  )
}

/**
 * Free tickets for artists, crew, press and friends. Each guest gets their own live
 * ticket link to send on WhatsApp or SMS. Doesn't count toward ticket limits or revenue.
 */
export function GuestList({ eventId, eventName, ticketTypes, tickets }) {
  const [origin, setOrigin] = useState("")
  const [name, setName] = useState("")
  const [typeId, setTypeId] = useState(ticketTypes[0]?.id ?? "")
  const [error, setError] = useState(null)
  const [added, setAdded] = useState(null) // { name, token }
  const [pending, startTransition] = useTransition()
  const nameRef = useRef(null)

  useEffect(() => setOrigin(window.location.origin), [])

  const typeName = Object.fromEntries(ticketTypes.map((t) => [t.id, t.name]))
  const checkedIn = tickets.filter((t) => t.checked_in_at).length
  const link = (token) => `${origin}/t/${token}`

  function submit(e) {
    e.preventDefault()
    setError(null)
    if (!name.trim()) {
      setError("Enter the guest's name.")
      nameRef.current?.focus()
      return
    }
    startTransition(async () => {
      try {
        const res = await addGuest(eventId, typeId, name)
        if (res?.error) {
          setError(res.error)
          return
        }
        setAdded({ name: name.trim(), token: res.token })
        setName("")
        nameRef.current?.focus()
      } catch {
        setError("We couldn't reach the server. Check your connection and try again.")
      }
    })
  }

  return (
    <section aria-labelledby="guests-heading" className="mt-10">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 id="guests-heading" className="text-h3 font-semibold text-n-900">Guest list</h2>
        {tickets.length > 0 && (
          <p className="text-ui text-n-500 tabular">
            {tickets.length} {tickets.length === 1 ? "guest" : "guests"} · {checkedIn} checked in
          </p>
        )}
      </div>
      <p className="mt-1 max-w-[62ch] text-ui text-n-500">
        Free tickets for artists, crew, press and friends. Each guest gets their own live ticket link to send on
        WhatsApp or SMS. Guest-list tickets don&apos;t count toward ticket limits or revenue.
      </p>

      <form onSubmit={submit} noValidate className="mt-4 grid gap-3 rounded-md border border-n-100 bg-n-0 p-4 sm:grid-cols-[minmax(0,1fr)_200px_auto] sm:items-end">
          <div>
            <label htmlFor="guest-name" className="text-caption font-medium text-n-700">Guest name</label>
            <input
              ref={nameRef}
              id="guest-name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              autoComplete="off"
              maxLength={100}
              placeholder="e.g. Sarah Namuli"
              aria-invalid={error ? "true" : undefined}
              aria-describedby={error ? "guest-error" : undefined}
              className={`mt-1.5 ${field}`}
            />
          </div>
          <div>
            <label htmlFor="guest-type" className="text-caption font-medium text-n-700">Ticket type</label>
            <select id="guest-type" value={typeId} onChange={(e) => setTypeId(e.target.value)} className={`mt-1.5 ${field}`}>
              {ticketTypes.map((t) => (
                <option key={t.id} value={t.id}>{t.name}</option>
              ))}
            </select>
          </div>
          <Button type="submit" disabled={pending}>
            <UserPlus {...ICON} />
            {pending ? "Adding…" : "Add guest"}
          </Button>
          {error && (
            <p id="guest-error" role="alert" className="text-ui text-danger sm:col-span-3">{error}</p>
          )}
      </form>

      {added && (
        <div role="status" className="mt-3 flex flex-col gap-3 rounded-md border border-n-100 bg-brand-tint p-4 sm:flex-row sm:items-center sm:justify-between">
          <p className="text-ui text-n-900">
            <span className="font-semibold">{added.name}</span>&apos;s ticket is ready. Send them the link.
          </p>
          <div className="flex gap-2">
            <CopyLink url={link(added.token)} />
            <Button asChild size="sm">
              <a href={whatsappHref(added.name, eventName, link(added.token))} target="_blank" rel="noopener noreferrer">
                <MessageCircle {...ICON} />
                WhatsApp
              </a>
            </Button>
          </div>
        </div>
      )}

      {tickets.length === 0 ? (
        <p className="mt-4 rounded-md border border-dashed border-n-200 px-4 py-6 text-center text-ui text-n-500">
          No guests yet. Add someone above and send them their ticket link.
        </p>
      ) : (
        <ul className="mt-4 divide-y divide-n-100 overflow-hidden rounded-md border border-n-100 bg-n-0">
          {tickets.map((t) => (
            <li key={t.id} className="flex flex-col gap-3 px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
              <div className="min-w-0">
                <p className="font-medium text-n-900 [overflow-wrap:anywhere]">{t.holder_name}</p>
                <p className="text-caption text-n-500">
                  {typeName[t.ticket_type_id] ?? "Ticket"} ·{" "}
                  {t.checked_in_at ? (
                    <span className="font-medium text-n-900">
                      Checked in {formatEventDate(t.checked_in_at).split(", ")[0]} at {formatEventTime(t.checked_in_at)}
                    </span>
                  ) : (
                    "Not checked in"
                  )}
                </p>
              </div>
              <div className="flex shrink-0 gap-2">
                <CopyLink url={link(t.token)} />
                <Button asChild variant="secondary" size="sm">
                  <a href={whatsappHref(t.holder_name, eventName, link(t.token))} target="_blank" rel="noopener noreferrer" aria-label={`Send ${t.holder_name}'s ticket on WhatsApp`}>
                    <MessageCircle {...ICON} />
                    WhatsApp
                  </a>
                </Button>
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}
