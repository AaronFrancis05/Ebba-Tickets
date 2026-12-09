"use client"

import { useEffect, useId, useRef, useState, useTransition } from "react"
import { CircleAlert, Loader2, Plus, Trash2 } from "lucide-react"

import { Button } from "@/components/ui/button"
import { cn } from "@/lib/utils"
import { createEvent } from "@/app/(dashboard)/events/actions"

const inputCls =
  "block w-full rounded-sm border border-n-200 bg-n-0 px-3 h-11 text-[16px] lg:text-ui text-n-900 placeholder:text-n-500 transition-colors hover:border-n-400 focus-visible:outline-2 focus-visible:outline-signal focus-visible:outline-offset-0 focus-visible:border-n-900 aria-[invalid=true]:border-danger"

function Field({ label, optional, hint, error, children, className }) {
  const id = useId()
  return (
    <div className={cn("min-w-0", className)}>
      <label htmlFor={id} className="flex items-baseline justify-between text-ui font-medium text-n-900">
        {label}
        {optional && <span className="text-caption font-normal text-n-500">Optional</span>}
      </label>
      <div className="mt-1.5">
        {children({ id, "aria-invalid": !!error, "aria-describedby": error ? `${id}-err` : hint ? `${id}-hint` : undefined })}
      </div>
      {error ? (
        <p id={`${id}-err`} className="mt-1.5 text-caption text-danger">{error}</p>
      ) : hint ? (
        <p id={`${id}-hint`} className="mt-1.5 text-caption text-n-500">{hint}</p>
      ) : null}
    </div>
  )
}

const newTier = () => ({ key: Math.random().toString(36).slice(2), name: "", price: "", qty: "" })

function validate(v) {
  const e = {}
  if (!v.name.trim()) e.name = "Give your event a name."
  if (!v.venue.trim()) e.venue = "Add the venue so guests know where to go."
  if (!v.date) e.date = "Pick the date of the event."
  if (!v.time) e.time = "Add a start time."
  v.tiers.forEach((t) => {
    if (!t.name.trim()) e[`${t.key}-name`] = "Name this ticket type."
    const price = t.price.trim() === "" ? NaN : Number(t.price)
    const qty = t.qty.trim() === "" ? NaN : Number(t.qty)
    if (!Number.isInteger(price) || price < 0) e[`${t.key}-price`] = "Enter a whole number in UGX (0 for free)."
    if (!Number.isInteger(qty) || qty < 1) e[`${t.key}-qty`] = "Enter how many are on sale (a whole number)."
  })
  return e
}

export function EventForm() {
  const [values, setValues] = useState({ name: "", venue: "", date: "", time: "20:00", about: "", tiers: [{ ...newTier(), name: "Regular" }] })
  const [touched, setTouched] = useState({})
  const [submitted, setSubmitted] = useState(false)
  const [attempt, setAttempt] = useState(0)
  const [pending, startTransition] = useTransition()
  const [saveError, setSaveError] = useState(null)
  const formRef = useRef(null)
  const errors = validate(values)
  const show = (k) => (submitted || touched[k]) && errors[k]
  const blur = (k) => () => setTouched((t) => ({ ...t, [k]: true }))
  const set = (k) => (e) => setValues((v) => ({ ...v, [k]: e.target.value }))
  const setTier = (key, k) => (e) =>
    setValues((v) => ({ ...v, tiers: v.tiers.map((t) => (t.key === key ? { ...t, [k]: e.target.value } : t)) }))

  const onSubmit = (e) => {
    e.preventDefault()
    setSubmitted(true)
    if (Object.keys(errors).length) {
      setAttempt((n) => n + 1)
      return
    }
    if (pending) return
    setSaveError(null)
    startTransition(async () => {
      // On success the action redirects to the new event; it only returns on failure.
      const result = await createEvent(values)
      if (result?.error) setSaveError(result.error)
    })
  }

  // After each failed submit has rendered its errors, move focus to the first invalid field.
  useEffect(() => {
    if (!attempt) return
    formRef.current?.querySelector('[aria-invalid="true"]')?.focus()
  }, [attempt])

  // Removing a ticket type is instant and reversible: an undo toast replaces a confirm dialog.
  const [removed, setRemoved] = useState(null) // { tier, index }
  const undoTimer = useRef(null)
  useEffect(() => () => clearTimeout(undoTimer.current), [])

  const removeTier = (t) => {
    const index = values.tiers.findIndex((x) => x.key === t.key)
    setValues((v) => ({ ...v, tiers: v.tiers.filter((x) => x.key !== t.key) }))
    setRemoved({ tier: t, index })
    clearTimeout(undoTimer.current)
    undoTimer.current = setTimeout(() => setRemoved(null), 8000)
  }

  const undoRemove = () => {
    if (!removed) return
    clearTimeout(undoTimer.current)
    setValues((v) => {
      const tiers = [...v.tiers]
      tiers.splice(Math.min(removed.index, tiers.length), 0, removed.tier)
      return { ...v, tiers }
    })
    setRemoved(null)
  }

  return (
    <form ref={formRef} onSubmit={onSubmit} noValidate className="mt-8 max-w-[680px] space-y-10">
      <fieldset className="space-y-5">
        <legend className="text-h3 font-semibold text-n-900">Event details</legend>
        <Field label="Event name" error={show("name")}>
          {(p) => <input {...p} className={inputCls} value={values.name} onChange={set("name")} onBlur={blur("name")} autoComplete="off" placeholder="e.g. Friday Live on the Rooftop" />}
        </Field>
        <Field label="Venue" hint="Include the area, e.g. Kololo, Kampala." error={show("venue")}>
          {(p) => <input {...p} className={inputCls} value={values.venue} onChange={set("venue")} onBlur={blur("venue")} autoComplete="off" />}
        </Field>
        <div className="grid gap-5 sm:grid-cols-2">
          <Field label="Date" error={show("date")}>
            {(p) => <input {...p} type="date" className={inputCls} value={values.date} onChange={set("date")} onBlur={blur("date")} />}
          </Field>
          <Field label="Start time" error={show("time")}>
            {(p) => <input {...p} type="time" className={inputCls} value={values.time} onChange={set("time")} onBlur={blur("time")} />}
          </Field>
        </div>
        <Field label="About the event" optional hint="Line-up, dress code, age limit, parking.">
          {(p) => <textarea {...p} rows={4} className={cn(inputCls, "h-auto py-2.5")} value={values.about} onChange={set("about")} />}
        </Field>
      </fieldset>

      <fieldset>
        <legend className="text-h3 font-semibold text-n-900">Ticket types</legend>
        <p className="mt-1 text-ui text-n-500">Prices are in Ugandan shillings. Use 0 for free tickets.</p>
        <ul className="mt-5 space-y-3">
          {values.tiers.map((t, i) => (
            <li key={t.key} className="grid gap-4 rounded-md border border-n-100 bg-n-0 p-4 sm:grid-cols-[1fr_9rem_7rem_auto] sm:items-start">
              <Field label="Name" error={show(`${t.key}-name`)}>
                {(p) => <input {...p} className={inputCls} value={t.name} onChange={setTier(t.key, "name")} onBlur={blur(`${t.key}-name`)} placeholder="VIP" />}
              </Field>
              <Field label="Price (UGX)" error={show(`${t.key}-price`)}>
                {(p) => <input {...p} inputMode="numeric" pattern="[0-9]*" className={cn(inputCls, "font-mono tabular")} value={t.price} onChange={setTier(t.key, "price")} onBlur={blur(`${t.key}-price`)} placeholder="50000" />}
              </Field>
              <Field label="Quantity" error={show(`${t.key}-qty`)}>
                {(p) => <input {...p} inputMode="numeric" pattern="[0-9]*" className={cn(inputCls, "font-mono tabular")} value={t.qty} onChange={setTier(t.key, "qty")} onBlur={blur(`${t.key}-qty`)} placeholder="200" />}
              </Field>
              <div className="sm:pt-7">
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  disabled={values.tiers.length === 1}
                  aria-label={`Remove ticket type ${t.name || i + 1}`}
                  onClick={() => removeTier(t)}
                >
                  <Trash2 strokeWidth={1.75} />
                </Button>
              </div>
            </li>
          ))}
        </ul>
        <Button type="button" variant="secondary" size="sm" className="mt-3" onClick={() => setValues((v) => ({ ...v, tiers: [...v.tiers, newTier()] }))}>
          <Plus strokeWidth={1.75} aria-hidden="true" />
          Add ticket type
        </Button>
      </fieldset>

      <div className="space-y-4 border-t border-n-100 pt-6">
        {saveError && (
          <p role="alert" className="flex gap-2 rounded-sm border border-danger/30 bg-n-0 p-3 text-ui text-n-900">
            <CircleAlert strokeWidth={1.75} className="mt-0.5 size-[18px] shrink-0 text-danger" aria-hidden="true" />
            {saveError}
          </p>
        )}
        <div className="flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
          <Button type="submit" disabled={pending} aria-disabled={pending}>
            {pending && <Loader2 strokeWidth={1.75} className="animate-spin" aria-hidden="true" />}
            {pending ? "Saving…" : "Save as draft"}
          </Button>
        </div>
      </div>
      <div
        role="status"
        aria-live="polite"
        className="pointer-events-none fixed inset-x-4 bottom-[calc(72px+env(safe-area-inset-bottom))] z-40 flex justify-center lg:bottom-6"
      >
        {removed && (
          <div className="pointer-events-auto flex w-full max-w-[420px] items-center justify-between gap-4 rounded-md bg-n-900 py-2 pl-4 pr-2 text-ui text-white shadow-1 animate-in fade-in slide-in-from-bottom-2 duration-200">
            <span className="min-w-0 truncate">
              Removed &ldquo;{removed.tier.name.trim() || "Untitled ticket type"}&rdquo;
            </span>
            <button
              type="button"
              onClick={undoRemove}
              className="h-11 shrink-0 cursor-pointer rounded-sm px-3 font-medium text-white underline underline-offset-4 hover:bg-white/10"
            >
              Undo
            </button>
          </div>
        )}
      </div>
    </form>
  )
}
