// Live ticket codes (see supabase/migrations/20261209170000_tickets_and_check_in.sql).
// mac = HMAC-SHA256(key = ticket secret, message = "<ticket id>.<window>"), window = 30 s.
// The QR carries "E1.<id>.<window>.<mac[0..10]>"; people can type mac[0..7] in upper case.

export const WINDOW_MS = 30_000

const enc = new TextEncoder()
const keys = new Map()

async function keyFor(secret) {
  if (!keys.has(secret)) {
    keys.set(
      secret,
      crypto.subtle.importKey("raw", enc.encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"])
    )
  }
  return keys.get(secret)
}

/** QR payload and typed code for one 30-second window. Runs in the browser (Web Crypto). */
export async function codeFor(ticketId, secret, windowIndex) {
  const sig = await crypto.subtle.sign("HMAC", await keyFor(secret), enc.encode(`${ticketId}.${windowIndex}`))
  const hex = Array.from(new Uint8Array(sig), (b) => b.toString(16).padStart(2, "0")).join("")
  return { payload: `E1.${ticketId}.${windowIndex}.${hex.slice(0, 10)}`, short: hex.slice(0, 7).toUpperCase() }
}
