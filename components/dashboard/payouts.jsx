"use client"

import { useId, useState, useTransition } from "react"
import { useRouter } from "next/navigation"
import { CircleAlert, CircleCheck, Clock, FlaskConical, Loader2, Send, XCircle } from "lucide-react"

import { Button } from "@/components/ui/button"
import { requestPayout, savePayoutAccount } from "@/app/(dashboard)/payouts/actions"
import { formatEventDate, formatUGX } from "@/lib/format"
import { formatUgPhone } from "@/lib/phone"

const ICON = { strokeWidth: 1.75, "aria-hidden": true }
const NETWORK = { MTN: "MTN", AIRTEL: "Airtel" }
const MIN_PAYOUT = 1000
const inputCls =
  "block h-11 w-full rounded-sm border border-n-200 bg-n-0 px-3 text-[16px] text-n-900 transition-colors placeholder:text-n-500 hover:border-n-400 focus-visible:border-n-900 focus-visible:outline-2 focus-visible:outline-offset-0 focus-visible:outline-signal aria-[invalid=true]:border-danger lg:text-ui"

function guessNetwork(phone) {
  const d = String(phone).replace(/\D/g, "").replace(/^256/, "").replace(/^0/, "")
  return ["70", "74", "75"].includes(d.slice(0, 2)) ? "AIRTEL" : "MTN"
}

/** Where payouts go: the name on the account, the number and the network. */
function AccountForm({ account, onDone }) {
  const router = useRouter()
  const id = useId()
  const [values, setValues] = useState({
    name: account?.name ?? "",
    phone: account ? account.phone.replace("+256", "0") : "",
    network: account?.network ?? "MTN",
  })
  const [networkTouched, setNetworkTouched] = useState(Boolean(account))
  const [errors, setErrors] = useState({})
  const [saving, start] = useTransition()

  const set = (k) => (e) => {
    const v = e.target.value
    setValues((s) => ({ ...s, [k]: v, ...(k === "phone" && !networkTouched ? { network: guessNetwork(v) } : {}) }))
  }

  const submit = (e) => {
    e.preventDefault()
    start(async () => {
      setErrors({})
      const res = await savePayoutAccount(values)
      if (res.errors) return setErrors(res.errors)
      router.refresh()
      onDone?.()
    })
  }

  return (
    <form onSubmit={submit} noValidate className="space-y-5">
      <div>
        <label htmlFor={`${id}-name`} className="text-ui font-medium text-n-900">Name on the account</label>
        <input
          id={`${id}-name`} className={`mt-1.5 ${inputCls}`} autoComplete="name" value={values.name} onChange={set("name")}
          aria-invalid={!!errors.name} aria-describedby={`${id}-name-${errors.name ? "err" : "hint"}`}
        />
        {errors.name ? (
          <p id={`${id}-name-err`} className="mt-1.5 text-caption text-danger">{errors.name}</p>
        ) : (
          <p id={`${id}-name-hint`} className="mt-1.5 text-caption text-n-500">As registered with MTN or Airtel, so the payout isn't held for a name check.</p>
        )}
      </div>
      <div>
        <label htmlFor={`${id}-phone`} className="text-ui font-medium text-n-900">Mobile money number</label>
        <input
          id={`${id}-phone`} className={`mt-1.5 ${inputCls}`} type="tel" inputMode="tel" autoComplete="tel" placeholder="0772 123 456"
          value={values.phone} onChange={set("phone")} aria-invalid={!!errors.phone} aria-describedby={errors.phone ? `${id}-phone-err` : undefined}
        />
        {errors.phone && <p id={`${id}-phone-err`} className="mt-1.5 text-caption text-danger">{errors.phone}</p>}
      </div>
      <fieldset>
        <legend className="text-ui font-medium text-n-900">Network</legend>
        <div className="mt-1.5 grid grid-cols-2 gap-2">
          {Object.entries(NETWORK).map(([value, label]) => (
            <label
              key={value}
              className="flex h-11 cursor-pointer items-center gap-2.5 rounded-sm border border-n-200 bg-n-0 px-3 text-ui text-n-900 transition-colors hover:border-n-400 has-[:checked]:border-n-900 has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-signal"
            >
              <input
                type="radio" name={`${id}-network`} value={value} checked={values.network === value}
                onChange={(e) => { setNetworkTouched(true); set("network")(e) }}
                className="size-4 accent-n-900"
              />
              {label}
            </label>
          ))}
        </div>
        {errors.network && <p className="mt-1.5 text-caption text-danger">{errors.network}</p>}
      </fieldset>
      {errors.form && <p role="alert" className="text-ui text-danger">{errors.form}</p>}
      <div className="flex gap-2">
        <Button type="submit" disabled={saving}>
          {saving && <Loader2 {...ICON} className="animate-spin motion-reduce:animate-none" />}
          {saving ? "Saving…" : "Save payout number"}
        </Button>
        {account && onDone && (
          <Button type="button" variant="secondary" disabled={saving} onClick={onDone}>Cancel</Button>
        )}
      </div>
    </form>
  )
}

function StatusLine({ p, live }) {
  if (p.status === "paid") {
    return (
      <span className="inline-flex items-center gap-1.5 text-caption font-medium text-n-900">
        <CircleCheck {...ICON} className="size-4" /> Sent{p.completed_at && <span className="font-normal text-n-500">{formatEventDate(p.completed_at)}</span>}
      </span>
    )
  }
  if (p.status === "failed") {
    return (
      <span className="inline-flex items-start gap-1.5 text-caption font-medium text-n-900">
        <XCircle {...ICON} className="mt-px size-4 shrink-0" />
        <span>Didn&apos;t go through. The money is back in your balance.{p.message && <span className="block font-normal text-n-500">{p.message}</span>}</span>
      </span>
    )
  }
  if (!p.transfer_id) {
    return (
      <span className="inline-flex items-start gap-1.5 text-caption font-medium text-warning">
        <Clock {...ICON} className="mt-px size-4 shrink-0" />
        <span>Requested<span className="block font-normal text-n-500">We&apos;ll send it to your mobile money soon.</span></span>
      </span>
    )
  }
  return (
    <span className="inline-flex items-center gap-1.5 text-caption font-medium text-warning">
      <Loader2 {...ICON} className="size-4 animate-spin motion-reduce:animate-none" />
      Sending<span className="font-normal text-n-500">{live ? "usually a few minutes" : "about 10 minutes in test mode"}</span>
    </span>
  )
}

/** The organizer's balance, where it goes, the Pay out button and past payouts. */
export function Payouts({ account, balance, payouts, live, enabled }) {
  const router = useRouter()
  const [editing, setEditing] = useState(!account)
  const [result, setResult] = useState(null) // { error } | { sent }
  const [paying, start] = useTransition()
  const sending = payouts.some((p) => p.status === "processing")
  const canPay = enabled && account && !sending && balance.available >= MIN_PAYOUT

  const pay = () =>
    start(async () => {
      setResult(null)
      try {
        const res = await requestPayout()
        setResult(res.error ? { error: res.error } : { sent: res.amount, requested: res.requested })
      } catch {
        setResult({ error: "We couldn't reach the server. Check your connection and try again." })
      }
      router.refresh()
    })

  const why = !enabled
    ? "Payouts open once mobile money payments are switched on."
    : !account
      ? "Add your mobile money number below first."
      : sending
        ? "You have a payout on its way. You can pay out again once it's sent."
        : balance.available < MIN_PAYOUT
          ? `You can pay out once you have at least ${formatUGX(MIN_PAYOUT)} available.`
          : null

  return (
    <>
      {!live && (
        <p className="mt-8 flex items-start gap-2 rounded-sm border border-n-200 bg-n-0 px-4 py-3 text-ui text-n-700">
          <FlaskConical {...ICON} className="mt-0.5 size-4 shrink-0" />
          <span><span className="font-semibold text-n-900">Test mode.</span> These figures come from sandbox payments, and payouts move no real money.</span>
        </p>
      )}

      <section aria-labelledby="balance-heading" className="mt-8 rounded-md border border-n-100 bg-n-0">
        <div className="flex flex-col gap-5 p-5 sm:flex-row sm:items-end sm:justify-between">
          <div className="min-w-0">
            <h2 id="balance-heading" className="text-caption text-n-500">Available to pay out</h2>
            <p className="mt-2 font-mono text-h2 font-medium text-n-900 tabular">
              <span className="mr-1.5 text-ui font-normal text-n-500">UGX</span>
              {balance.available.toLocaleString("en-UG")}
            </p>
            {account && !editing && (
              <p className="mt-1 text-caption text-n-500 [overflow-wrap:anywhere]">
                To {NETWORK[account.network]} {formatUgPhone(account.phone)} · {account.name}
              </p>
            )}
          </div>
          <div className="sm:text-right">
            <Button size="lg" className="w-full sm:w-auto" disabled={!canPay || paying} onClick={pay}>
              {paying ? <Loader2 {...ICON} className="animate-spin motion-reduce:animate-none" /> : <Send {...ICON} />}
              {paying ? "Sending…" : canPay ? `Pay out ${formatUGX(balance.available)}` : "Pay out"}
            </Button>
          </div>
        </div>
        {(why || result) && (
          <div className="border-t border-n-100 px-5 py-3">
            {result?.error ? (
              <p role="alert" className="flex items-start gap-2 text-ui text-n-900">
                <CircleAlert {...ICON} className="mt-0.5 size-4 shrink-0 text-danger" />{result.error}
              </p>
            ) : result?.sent ? (
              <p role="status" className="flex items-start gap-2 text-ui text-n-900">
                <CircleCheck {...ICON} className="mt-0.5 size-4 shrink-0" />
                {result.requested
                  ? `Payout of ${formatUGX(result.sent)} requested. It's marked Sent below once it's on its way to your mobile money.`
                  : `${formatUGX(result.sent)} is on its way to your mobile money.`}
              </p>
            ) : (
              <p className="text-caption text-n-500">{why}</p>
            )}
          </div>
        )}
        <dl className="grid grid-cols-2 border-t border-n-100 sm:grid-cols-4">
          {[
            { label: "Ticket sales", value: balance.gross },
            { label: "Ebba Tickets fee (5%)", value: balance.fees, minus: true },
            { label: "On hold", value: balance.on_hold, note: "Until 24 hours after each event starts" },
            { label: "Paid out", value: balance.paid_out + balance.processing },
          ].map((s, i) => (
            <div key={s.label} className={`min-w-0 p-4 sm:p-5 ${i % 2 ? "border-l border-n-100" : ""} ${i > 1 ? "border-t border-n-100 sm:border-t-0" : ""} ${i === 2 ? "sm:border-l" : ""}`}>
              <dt className="text-caption text-n-500">{s.label}</dt>
              <dd className="mt-1 font-mono text-ui text-n-900 tabular">{s.minus && s.value > 0 ? "− " : ""}{formatUGX(s.value)}</dd>
              {s.note && <dd className="mt-1 text-caption text-n-500">{s.note}</dd>}
            </div>
          ))}
        </dl>
      </section>

      <section aria-labelledby="account-heading" className="mt-10">
        <div className="flex items-baseline justify-between gap-4">
          <h2 id="account-heading" className="text-h3 font-semibold text-n-900">Payout number</h2>
          {account && !editing && (
            <button type="button" onClick={() => setEditing(true)} className="text-ui font-medium text-n-700 underline-offset-4 hover:text-n-900 hover:underline">
              Change
            </button>
          )}
        </div>
        {editing ? (
          <div className="mt-4 max-w-[480px] rounded-md border border-n-100 bg-n-0 p-5">
            {!account && <p className="mb-5 text-ui text-n-500">Where we send your ticket money. You can change it any time.</p>}
            <AccountForm account={account} onDone={account ? () => setEditing(false) : null} />
          </div>
        ) : (
          <p className="mt-2 text-ui text-n-500">
            Payouts go to {NETWORK[account.network]} {formatUgPhone(account.phone)}, registered to {account.name}.
          </p>
        )}
      </section>

      <section aria-labelledby="history-heading" className="mt-10">
        <h2 id="history-heading" className="text-h3 font-semibold text-n-900">Payout history</h2>
        {payouts.length === 0 ? (
          <p className="mt-2 text-ui text-n-500">No payouts yet. Each one you make will be listed here.</p>
        ) : (
          <ul className="mt-4 divide-y divide-n-100 rounded-md border border-n-100 bg-n-0">
            {payouts.map((p) => (
              <li key={p.id} className="flex flex-col gap-1.5 p-4 sm:flex-row sm:items-start sm:justify-between sm:gap-6 sm:p-5">
                <div className="min-w-0">
                  <p className="font-mono text-ui font-medium text-n-900 tabular">{formatUGX(p.amount_ugx)}</p>
                  <p className="mt-0.5 text-caption text-n-500 [overflow-wrap:anywhere]">
                    {formatEventDate(p.created_at)} · {NETWORK[p.network] ?? p.network} {formatUgPhone(p.phone)}
                  </p>
                </div>
                <div className="sm:max-w-[50%] sm:text-right"><StatusLine p={p} live={live} /></div>
              </li>
            ))}
          </ul>
        )}
      </section>
    </>
  )
}
