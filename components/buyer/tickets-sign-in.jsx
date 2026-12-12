"use client"

import { useRef, useState, useTransition } from "react"
import { useRouter } from "next/navigation"

import { Button } from "@/components/ui/button"
import { sendLoginCode, verifyLoginCode } from "@/app/tickets/actions"

const field =
  "mt-1.5 block h-12 w-full rounded-sm border border-ink-700 bg-ink-900 px-3 text-[16px] text-ink-50 transition-colors placeholder:text-ink-300 hover:border-ink-300 focus-visible:border-ink-50 focus-visible:outline-2 focus-visible:outline-offset-0 focus-visible:outline-signal aria-[invalid=true]:border-signal"

/** Two steps: the email the tickets were bought with, then the code sent to it. */
export function TicketsSignIn() {
  const router = useRouter()
  const [step, setStep] = useState("email") // email | code
  const [email, setEmail] = useState("")
  const [code, setCode] = useState("")
  const [error, setError] = useState(null) // { error, field?, resend? }
  const [notice, setNotice] = useState(null)
  const [pending, startTransition] = useTransition()
  const emailRef = useRef(null)
  const codeRef = useRef(null)

  function run(fn) {
    setError(null)
    startTransition(async () => {
      try {
        await fn()
      } catch {
        setError({ error: "We couldn't reach the server. Check your connection and try again." })
      }
    })
  }

  function askForCode(e) {
    e?.preventDefault()
    setNotice(null)
    run(async () => {
      const res = await sendLoginCode(email)
      if (res.error) {
        setError(res)
        if (step === "email") emailRef.current?.focus()
        return
      }
      setCode("")
      setStep("code")
      setNotice(step === "code" ? "We sent a new code. Use the newest email." : null)
      requestAnimationFrame(() => codeRef.current?.focus())
    })
  }

  function checkCode(e) {
    e.preventDefault()
    run(async () => {
      const res = await verifyLoginCode(email, code)
      if (res.error) {
        setError(res)
        codeRef.current?.focus()
        return
      }
      router.refresh()
    })
  }

  const errorBox = error && (
    <p id="tickets-error" role="alert" className="rounded-sm border border-signal/60 px-4 py-3 text-ui">
      {error.error}
    </p>
  )

  if (step === "email") {
    const emailErr = error?.field === "email"
    return (
      <form onSubmit={askForCode} noValidate className="mt-8 max-w-[480px] space-y-5">
        <div>
          <label htmlFor="tickets-email" className="text-ui font-medium">Email</label>
          <input
            ref={emailRef}
            id="tickets-email"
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
            aria-describedby={error ? "tickets-error" : "tickets-email-hint"}
            className={field}
          />
          <p id="tickets-email-hint" className="mt-1.5 text-caption text-ink-300">The email you gave when you got your tickets.</p>
        </div>
        {errorBox}
        <Button type="submit" variant="signal" size="lg" className="w-full disabled:opacity-100 disabled:bg-ink-800 disabled:text-ink-300" disabled={pending}>
          {pending ? "Sending a code…" : "Email me a code"}
        </Button>
      </form>
    )
  }

  const codeErr = error?.field === "code"
  return (
    <form onSubmit={checkCode} noValidate className="mt-8 max-w-[480px] space-y-5">
      <p className="text-body text-ink-300">
        If <span className="font-semibold text-ink-50 [overflow-wrap:anywhere]">{email.trim().toLowerCase()}</span> has tickets with
        us, a 6-digit code is on its way. Check spam too.
      </p>
      <div>
        <label htmlFor="tickets-code" className="text-ui font-medium">Code</label>
        <input
          ref={codeRef}
          id="tickets-code"
          inputMode="numeric"
          autoComplete="one-time-code"
          pattern="[0-9]*"
          maxLength={6}
          value={code}
          onChange={(e) => setCode(e.target.value.replace(/\D/g, "").slice(0, 6))}
          placeholder="123456"
          aria-invalid={codeErr || undefined}
          aria-describedby={error ? "tickets-error" : undefined}
          className={`${field} font-mono tracking-[0.3em]`}
        />
      </div>
      {notice && !error && <p role="status" className="text-ui text-ink-300">{notice}</p>}
      {errorBox}
      <Button type="submit" variant="signal" size="lg" className="w-full disabled:opacity-100 disabled:bg-ink-800 disabled:text-ink-300" disabled={pending}>
        {pending ? "Checking…" : "Show my tickets"}
      </Button>
      <div className="flex flex-wrap gap-x-6 gap-y-2 text-ui">
        <button type="button" onClick={askForCode} disabled={pending} className="font-medium underline underline-offset-4 disabled:opacity-60">
          Send a new code
        </button>
        <button
          type="button"
          onClick={() => {
            setStep("email")
            setError(null)
            setNotice(null)
            requestAnimationFrame(() => emailRef.current?.focus())
          }}
          disabled={pending}
          className="font-medium text-ink-300 underline underline-offset-4 hover:text-ink-50 disabled:opacity-60"
        >
          Use a different email
        </button>
      </div>
    </form>
  )
}
