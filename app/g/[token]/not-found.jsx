import { Ban } from "lucide-react"

export default function GateNotFound() {
  return (
    <main className="night flex min-h-dvh flex-col items-center justify-center gap-3 bg-ink-950 px-8 text-center text-ink-50">
      <Ban strokeWidth={1.75} aria-hidden="true" className="size-10 text-ink-300" />
      <h1 className="text-h3 font-semibold">This scanner link doesn&apos;t work</h1>
      <p className="max-w-[36ch] text-ui text-ink-300">
        The link may be incomplete. Open it again from the message the organizer sent you, or ask them for a new one.
      </p>
    </main>
  )
}
