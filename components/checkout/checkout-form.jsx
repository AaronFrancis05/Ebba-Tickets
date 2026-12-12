"use client"

import { useRef, useState, useTransition } from "react"
import Link from "next/link"

import { Button } from "@/components/ui/button"
import { placeOrder } from "@/app/e/actions"

const field =
  "mt-1.5 block h-12 w-full rounded-sm border border-ink-700 bg-ink-900 px-3 text-[16px] text-ink-50 transition-colors placeholder:text-ink-300 hover:border-ink-300 focus-visible:border-ink-50 focus-visible:outline-2 focus-visible:outline-offset-0 focus-visible:outline-signal aria-[invalid=true]:border-signal"

/** Name, mobile number and email, then place the order. The server redirects to the order page. */
export function CheckoutForm({ eventId, slug, items, free, totalLabel }) {
  const [name, setName] = useState("")
  const [phone, setPhone] = useState("")
  const [email, setEmail] = useState("")
  const [error, setError] = useState(null) // { error, field?, back? }
  const [pending, startTransition] = useTransition()
  const nameRef = useRef(null)
  const phoneRef = useRef(null)
  const emailRef = useRef(null)

  function submit(e) {
    e.preventDefault()
    setError(null)
    startTransition(async () => {
      try {
        const res = await placeOrder(eventId, slug, items, name, phone, email)
        // On success the action redirects, so we only get here with an error.
        if (res?.error) {
          setError(res)
          if (res.field === "name") nameRef.current?.focus()
          if (res.field === "phone") phoneRef.current?.focus()
          if (res.field === "email") emailRef.current?.focus()
        }
      } catch (err) {
        // Next's redirect is thrown as a special error and handled by the router.
        if (err?.digest?.startsWith?.("NEXT_REDIRECT")) throw err
        setError({ error: "We couldn't reach the server. Check your connection and try again." })
      }
    })
  }

  const nameErr = error?.field === "name"
  const phoneErr = error?.field === "phone"
  const emailErr = error?.field === "email"

  return (
    <form onSubmit={submit} noValidate className="mt-8 max-w-[480px] space-y-5">
      <div>
        <label htmlFor="buyer-name" className="text-ui font-medium">Your name</label>
        <input
          ref={nameRef}
          id="buyer-name"
          value={name}
          onChange={(e) => setName(e.target.value)}
          autoComplete="name"
          maxLength={100}
          placeholder="e.g. Sarah Namuli"
          aria-invalid={nameErr || undefined}
          aria-describedby={nameErr ? "checkout-error" : "buyer-name-hint"}
          className={field}
        />
        <p id="buyer-name-hint" className="mt-1.5 text-caption text-ink-300">Printed on your tickets. You can send tickets on to friends later.</p>
      </div>
      <div>
        <label htmlFor="buyer-phone" className="text-ui font-medium">Mobile number</label>
        <input
          ref={phoneRef}
          id="buyer-phone"
          type="tel"
          inputMode="tel"
          value={phone}
          onChange={(e) => setPhone(e.target.value)}
          autoComplete="tel"
          placeholder="0772 123 456"
          aria-invalid={phoneErr || undefined}
          aria-describedby={phoneErr ? "checkout-error" : "buyer-phone-hint"}
          className={field}
        />
        <p id="buyer-phone-hint" className="mt-1.5 text-caption text-ink-300">
          {free ? "MTN or Airtel. Used to keep free tickets fair: up to 10 per number." : "The MTN or Airtel number you'll pay with."}
        </p>
      </div>

      <div>
        <label htmlFor="buyer-email" className="text-ui font-medium">Email</label>
        <input
          ref={emailRef}
          id="buyer-email"
          type="email"
          inputMode="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          autoComplete="email"
          autoCapitalize="none"
          spellCheck={false}
          maxLength={254}
          placeholder="name@gmail.com"
          aria-invalid={emailErr || undefined}
          aria-describedby={emailErr ? "checkout-error" : "buyer-email-hint"}
          className={field}
        />
        <p id="buyer-email-hint" className="mt-1.5 text-caption text-ink-300">
          We send your tickets here. Use it to find them again under My tickets.
        </p>
      </div>

      {error && (
        <p id="checkout-error" role="alert" className="rounded-sm border border-signal/60 px-4 py-3 text-ui">
          {error.error}{" "}
          {error.back && (
            <Link href={`/e/${slug}`} className="font-semibold underline underline-offset-4">Back to the event</Link>
          )}
        </p>
      )}

      <Button type="submit" variant="signal" size="lg" className="w-full disabled:opacity-100 disabled:bg-ink-800 disabled:text-ink-300" disabled={pending}>
        {pending ? (free ? "Getting your tickets…" : "Holding your tickets…") : free ? "Get my tickets" : `Continue to pay ${totalLabel}`}
      </Button>
    </form>
  )
}
