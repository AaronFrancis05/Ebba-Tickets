// Formats from DESIGN.md: "UGX 50,000" and "Fri 14 Mar, 8:00 pm" in Kampala time.
const TZ = "Africa/Kampala"

export function formatUGX(n) {
  return `UGX ${new Intl.NumberFormat("en-UG", { maximumFractionDigits: 0 }).format(n)}`
}

export function formatEventDate(iso) {
  const d = new Date(iso)
  const day = new Intl.DateTimeFormat("en-GB", { weekday: "short", day: "numeric", month: "short", timeZone: TZ }).format(d)
  const time = new Intl.DateTimeFormat("en-GB", { hour: "numeric", minute: "2-digit", hour12: true, timeZone: TZ })
    .format(d)
    .replace(" ", " ")
    .toLowerCase()
  return `${day}, ${time}`
}

export function isPast(iso) {
  return new Date(iso).getTime() < Date.now()
}
