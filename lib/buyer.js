import "server-only"

import { createHash, createHmac, randomInt, timingSafeEqual } from "node:crypto"
import { cookies, headers } from "next/headers"
import { after } from "next/server"

import { renderEmail, sendEmail } from "@/lib/email"
import { formatEventDate, formatUGX } from "@/lib/format"
import { createPublicSupabaseClient } from "@/utils/supabase"

// Buyers have no accounts. "My tickets" proves an email with a 6-digit code sent
// to it, then keeps a signed cookie for 30 days. Order confirmations go to the
// same email once, when an order is paid.

export const EMAIL = /^[^@\s]+@[^@\s]+\.[^@\s]+$/

/** Lower-cased, trimmed email, or null when it doesn't look like one. */
export function normalizeEmail(input) {
  if (typeof input !== "string") return null
  const email = input.trim().toLowerCase()
  if (email.length > 254 || !EMAIL.test(email)) return null
  return email
}

function secret() {
  const s = process.env.PAYMENTS_DB_SECRET
  if (!s) throw new Error("PAYMENTS_DB_SECRET is not set")
  return s
}

export function newLoginCode() {
  return String(randomInt(0, 1_000_000)).padStart(6, "0")
}

export function hashLoginCode(email, code) {
  return createHash("sha256").update(`ebba-login-code:${email}:${code}:${secret()}`).digest("hex")
}

/** The site's own address, for links in emails. */
export async function siteUrl() {
  if (process.env.APP_URL) return process.env.APP_URL.replace(/\/$/, "")
  const h = await headers()
  const host = h.get("x-forwarded-host") ?? h.get("host")
  const proto = h.get("x-forwarded-proto") ?? (host?.startsWith("127.0.0.1") || host?.startsWith("localhost") ? "http" : "https")
  return `${proto}://${host}`
}

// Session cookie: base64url(email).expiresAt.hmac

const COOKIE = "ebba_buyer"
const SESSION_DAYS = 30

function sign(payload) {
  const key = createHash("sha256").update(`ebba-buyer-session:${secret()}`).digest()
  return createHmac("sha256", key).update(payload).digest("base64url")
}

export async function startBuyerSession(email) {
  const expires = Date.now() + SESSION_DAYS * 86_400_000
  const payload = `${Buffer.from(email).toString("base64url")}.${expires}`
  const jar = await cookies()
  jar.set(COOKIE, `${payload}.${sign(payload)}`, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    expires: new Date(expires),
  })
}

export async function endBuyerSession() {
  const jar = await cookies()
  jar.delete(COOKIE)
}

/** The signed-in buyer's email, or null. */
export async function buyerEmail() {
  const jar = await cookies()
  const value = jar.get(COOKIE)?.value
  if (!value) return null
  const [b64, expires, mac] = value.split(".")
  if (!b64 || !expires || !mac) return null
  const expected = Buffer.from(sign(`${b64}.${expires}`))
  const given = Buffer.from(mac)
  if (expected.length !== given.length || !timingSafeEqual(expected, given)) return null
  if (!(Number(expires) > Date.now())) return null
  return normalizeEmail(Buffer.from(b64, "base64url").toString())
}

/** Paid orders for an email, newest events first. Returns [] on failure. */
export async function ordersForEmail(email) {
  const { data, error } = await createPublicSupabaseClient().rpc("orders_for_email", {
    p_email: email,
    p_secret: secret(),
  })
  if (error || data?.error) {
    console.error("orders_for_email failed", error ?? data.error)
    return null
  }
  return data.orders
}

/**
 * Emails the order confirmation once, after an order is paid. Safe to call more
 * than once: the database lets only the first call through. Never throws.
 */
export async function sendOrderConfirmation(token, base) {
  try {
    const db = createPublicSupabaseClient()
    const { data, error } = await db.rpc("claim_order_email", { p_token: token, p_secret: secret() })
    if (error || data?.error) {
      console.error("claim_order_email failed", error ?? data.error)
      return { sent: false }
    }
    if (data.skip) return { sent: false }

    base ??= await siteUrl()
    const lines = data.items.map((i) => `${i.quantity} × ${i.name}`).join(", ")
    const count = data.items.reduce((n, i) => n + i.quantity, 0)
    const { html, text } = renderEmail({
      heading: `You're going to ${data.event_name}`,
      blocks: [
        `Hi ${data.buyer_name}, your ${count === 1 ? "ticket is" : "tickets are"} ready.`,
        `${formatEventDate(data.starts_at)} · ${data.venue}`,
        `${lines}${data.total_ugx > 0 ? ` · ${formatUGX(data.total_ugx)} paid` : " · Free"}`,
        "Open your order at the gate and show each ticket's QR code. Save it to your phone first and it opens without data.",
      ],
      button: { label: count === 1 ? "Open your ticket" : "Open your tickets", href: `${base}/o/${token}` },
      footer: `Lost this email? Find all your tickets at ${base}/tickets with this email address.`,
    })
    const res = await sendEmail({ to: data.email, subject: `Your tickets for ${data.event_name}`, html, text })
    if (!res.sent) {
      // Not sent (email not set up, or Resend failed): don't mark it sent, so a
      // later payment check or webhook can try again.
      await db.rpc("release_order_email", { p_token: token, p_secret: secret() })
    }
    return res
  } catch (error) {
    console.error("sendOrderConfirmation failed", error?.message ?? error)
    return { sent: false }
  }
}

/** Sends the confirmation after the response, so the buyer doesn't wait on email. */
export async function confirmOrderLater(token) {
  let base
  try {
    base = await siteUrl()
  } catch {
    base = undefined
  }
  after(() => sendOrderConfirmation(token, base))
}
