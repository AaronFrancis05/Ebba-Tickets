"use client"

import { useId, useState, useTransition } from "react"
import { useRouter } from "next/navigation"
import { CircleCheck, Copy, ExternalLink, FlaskConical, XCircle } from "lucide-react"

import { Button } from "@/components/ui/button"
import { markPayout } from "@/app/(dashboard)/admin/payouts/actions"
import { formatEventDate, formatUGX } from "@/lib/format"
import { formatUgPhone } from "@/lib/phone"

const ICON = { strokeWidth: 1.75, "aria-hidden": true }
const NETWORK = { MTN: "MTN", AIRTEL: "Airtel" }

function CopyValue({ label, value }) {
  const [copied, setCopied] = useState(false)
  return (
    <button
      type="button"
      onClick={() => navigator.clipboard?.writeText(value).then(() => { setCopied(true); setTimeout(() => setCopied(false), 1500) }, () => {})}
      className="inline-flex items-center gap-1.5 rounded-sm font-mono text-ui text-n-900 tabular underline-offset-4 hover:underline"
      aria-label={`Copy ${label}`}
    >
      {value}
      <Copy {...ICON} className="size-3.5 text-n-500" />
      <span aria-live="polite" className="text-caption font-sans text-n-500">{copied ? "Copied" : ""}</span>
    </button>
  )
}

function Request({ p }) {
  const router = useRouter()
  const id = useId()
  const [note, setNote] = useState("")
  const [error, setError] = useState(null)
  const [busy, start] = useTransition()
  const digits = p.phone.replace(/\D/g, "")

  const mark = (status) =>
    start(async () => {
      setError(null)
      const res = await markPayout(p.id, status, note)
      if (res.error) setError(res.error)
      router.refresh()
    })

  return (
    <li className="p-4 sm:p-5">
      <div className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1">
        <p className="font-mono text-h3 font-medium text-n-900 tabular">{formatUGX(p.amount_ugx)}</p>
        <p className="text-caption text-n-500">Requested {formatEventDate(p.created_at)}</p>
      </div>
      {!p.live && (
        <p className="mt-1 inline-flex items-center gap-1.5 text-caption text-n-500"><FlaskConical {...ICON} className="size-3.5" />Test mode: no real money to send</p>
      )}
      <dl className="mt-3 grid gap-x-6 gap-y-2 text-ui sm:grid-cols-[auto_1fr]">
        <dt className="text-n-500">Send to</dt>
        <dd className="flex flex-wrap items-center gap-x-3"><span>{NETWORK[p.network] ?? p.network}</span><CopyValue label="number" value={digits} /></dd>
        <dt className="text-n-500">Name</dt>
        <dd className="[overflow-wrap:anywhere]">{p.name}</dd>
        <dt className="text-n-500">Amount</dt>
        <dd><CopyValue label="amount" value={String(p.amount_ugx)} /></dd>
        {p.events && (<><dt className="text-n-500">Organizer of</dt><dd className="[overflow-wrap:anywhere] text-n-700">{p.events}</dd></>)}
      </dl>
      <div className="mt-4 max-w-[480px]">
        <label htmlFor={id} className="text-caption font-medium text-n-700">Flutterwave reference or reason <span className="font-normal text-n-500">(optional)</span></label>
        <input
          id={id} value={note} onChange={(e) => setNote(e.target.value)} maxLength={200}
          className="mt-1 block h-10 w-full rounded-sm border border-n-200 bg-n-0 px-3 text-[16px] text-n-900 hover:border-n-400 focus-visible:border-n-900 focus-visible:outline-2 focus-visible:outline-signal lg:text-ui"
        />
      </div>
      {error && <p role="alert" className="mt-2 text-ui text-danger">{error}</p>}
      <div className="mt-3 flex flex-wrap gap-2">
        <Button size="sm" disabled={busy} onClick={() => mark("paid")}><CircleCheck {...ICON} />Mark as sent</Button>
        <Button size="sm" variant="secondary" disabled={busy} onClick={() => mark("failed")}><XCircle {...ICON} />Couldn&apos;t send: return to balance</Button>
      </div>
    </li>
  )
}

/** Requests to send by hand from Flutterwave, then the most recent finished payouts. */
export function AdminPayouts({ payouts }) {
  const open = payouts.filter((p) => p.status === "processing")
  const done = payouts.filter((p) => p.status !== "processing")
  return (
    <>
      <p className="mt-8 text-ui text-n-500">
        In Flutterwave go to <span className="font-medium text-n-900">Transfers → New transfer → Mobile money (Uganda)</span>, send the exact amount, then mark it sent here.{" "}
        <a href="https://app.flutterwave.com/dashboard/transfers" target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 font-medium text-n-900 underline underline-offset-4">
          Open Flutterwave transfers<ExternalLink {...ICON} className="size-3.5" />
        </a>
      </p>
      <section aria-labelledby="open-heading" className="mt-8">
        <h2 id="open-heading" className="text-h3 font-semibold text-n-900">To send ({open.length})</h2>
        {open.length === 0 ? (
          <p className="mt-2 text-ui text-n-500">Nothing to send. New requests appear here.</p>
        ) : (
          <ul className="mt-4 divide-y divide-n-100 rounded-md border border-n-100 bg-n-0">{open.map((p) => <Request key={p.id} p={p} />)}</ul>
        )}
      </section>
      {done.length > 0 && (
        <section aria-labelledby="done-heading" className="mt-10">
          <h2 id="done-heading" className="text-h3 font-semibold text-n-900">Recently finished</h2>
          <ul className="mt-4 divide-y divide-n-100 rounded-md border border-n-100 bg-n-0">
            {done.map((p) => (
              <li key={p.id} className="flex flex-col gap-1 p-4 text-ui sm:flex-row sm:items-baseline sm:justify-between sm:gap-6">
                <span className="min-w-0 [overflow-wrap:anywhere]">
                  <span className="font-mono font-medium tabular">{formatUGX(p.amount_ugx)}</span>
                  <span className="text-n-500"> · {p.name} · {NETWORK[p.network] ?? p.network} {formatUgPhone(p.phone)}{!p.live && " · test"}</span>
                </span>
                <span className="shrink-0 text-caption text-n-500">
                  {p.status === "paid" ? "Sent" : "Returned to balance"} {p.completed_at && formatEventDate(p.completed_at)}
                </span>
              </li>
            ))}
          </ul>
        </section>
      )}
    </>
  )
}
