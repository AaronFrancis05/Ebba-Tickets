import { getPublicEvent } from "@/lib/events"

// iCalendar text: escape backslashes, semicolons, commas and newlines (RFC 5545 §3.3.11).
const esc = (s) => String(s).replace(/\\/g, "\\\\").replace(/;/g, "\\;").replace(/,/g, "\\,").replace(/\r?\n/g, "\\n")
const stamp = (d) => d.toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, "")

/** "Add to calendar": a one-event .ics file for a published event. */
export async function GET(request, { params }) {
  const { slug } = await params
  const { event, error } = await getPublicEvent(slug)
  if (error) return new Response("We couldn't load this event. Try again.", { status: 503 })
  if (!event) return new Response("This event isn't available.", { status: 404 })

  const url = new URL(`/e/${event.slug}`, request.url).toString()
  const lines = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//Ebba Tickets//Event//EN",
    "CALSCALE:GREGORIAN",
    "METHOD:PUBLISH",
    "BEGIN:VEVENT",
    `UID:${event.id}@ebba-tickets`,
    `DTSTAMP:${stamp(new Date())}`,
    `DTSTART:${stamp(new Date(event.starts_at))}`,
    `SUMMARY:${esc(event.name)}`,
    `LOCATION:${esc(event.venue)}`,
    `DESCRIPTION:${esc(`Tickets: ${url}`)}`,
    `URL:${url}`,
    "END:VEVENT",
    "END:VCALENDAR",
  ]

  return new Response(lines.join("\r\n") + "\r\n", {
    headers: {
      "Content-Type": "text/calendar; charset=utf-8",
      "Content-Disposition": `attachment; filename="${event.slug}.ics"`,
      "Cache-Control": "no-store",
    },
  })
}
