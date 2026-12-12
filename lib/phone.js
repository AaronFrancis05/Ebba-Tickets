// Ugandan mobile numbers, as mobile money uses them. Accepts what people type:
// "0772 123 456", "772123456", "+256 772 123456", "256-772-123-456".

/** "+256772123456", or null if it isn't a Ugandan mobile number. */
export function normalizeUgPhone(input) {
  let d = String(input ?? "").replace(/[^\d]/g, "")
  if (d.startsWith("256")) d = d.slice(3)
  else if (d.startsWith("0")) d = d.slice(1)
  return /^7\d{8}$/.test(d) ? `+256${d}` : null
}

/** "+256 772 123 456" for display. */
export function formatUgPhone(e164) {
  const d = e164.replace("+256", "")
  return `+256 ${d.slice(0, 3)} ${d.slice(3, 6)} ${d.slice(6)}`
}

/** "MTN" or "AIRTEL" from a "+2567…" number's prefix, or null for other networks. */
export function ugNetwork(e164) {
  const p = String(e164 ?? "").slice(4, 6)
  if (["76", "77", "78", "79"].includes(p)) return "MTN"
  if (["70", "74", "75"].includes(p)) return "AIRTEL"
  return null
}
