"use server"

import { endBuyerSession, hashLoginCode, newLoginCode, normalizeEmail, startBuyerSession } from "@/lib/buyer"
import { emailEnabled, renderEmail, sendEmail } from "@/lib/email"
import { createPublicSupabaseClient } from "@/utils/supabase"

const BAD_EMAIL = { error: "Enter the email you bought with, like name@gmail.com.", field: "email" }
const OFFLINE = { error: "We couldn't reach the server. Check your connection and try again." }

/** In production, sign-in needs real email. Locally the code goes to the server log. */
function canSend() {
  return emailEnabled() || process.env.NODE_ENV !== "production"
}

/**
 * Emails a 6-digit code. The answer is the same whether or not the email has
 * orders, so the form can't be used to find out who bought tickets.
 * Returns { ok: true } or { error, field? }.
 */
export async function sendLoginCode(emailInput) {
  const email = normalizeEmail(emailInput)
  if (!email) return BAD_EMAIL
  if (!canSend()) return { error: "Signing in by email isn't switched on yet. Open your tickets from your order link for now." }

  const code = newLoginCode()
  try {
    const { data, error } = await createPublicSupabaseClient().rpc("start_email_login", {
      p_email: email,
      p_code_hash: hashLoginCode(email, code),
      p_secret: process.env.PAYMENTS_DB_SECRET,
    })
    if (error) {
      console.error("start_email_login failed", error)
      return { error: "We couldn't send a code. Try again." }
    }
    if (data?.error === "too_many") return { error: "That's a lot of codes for one email. Wait an hour, then ask for a new one." }
    if (data?.error === "bad_email") return BAD_EMAIL
    if (data?.error) return { error: "We couldn't send a code. Try again." }
  } catch (error) {
    console.error("start_email_login failed", error)
    return OFFLINE
  }

  const { html, text } = renderEmail({
    heading: "Your code for My tickets",
    blocks: ["Enter this code on Ebba Tickets to see your tickets. It works for 15 minutes.", { code }],
    footer: "Didn't ask for this? Ignore this email. Nobody can see your tickets without the code.",
  })
  const res = await sendEmail({ to: email, subject: `${code} is your Ebba Tickets code`, html, text })
  if (!res.sent && res.reason === "send_failed") return { error: "We couldn't send the email. Try again in a minute." }
  return { ok: true }
}

/** Checks the code and signs the buyer in. Returns { ok: true } or { error, field? }. */
export async function verifyLoginCode(emailInput, codeInput) {
  const email = normalizeEmail(emailInput)
  if (!email) return BAD_EMAIL
  const code = String(codeInput ?? "").replace(/\D/g, "")
  if (code.length !== 6) return { error: "Enter the 6-digit code from the email.", field: "code" }

  try {
    const { data, error } = await createPublicSupabaseClient().rpc("verify_email_login", {
      p_email: email,
      p_code_hash: hashLoginCode(email, code),
      p_secret: process.env.PAYMENTS_DB_SECRET,
    })
    if (error) {
      console.error("verify_email_login failed", error)
      return { error: "We couldn't check the code. Try again." }
    }
    switch (data?.error) {
      case undefined:
        break
      case "wrong_code":
        return { error: "That code isn't right. Check the newest email from us and try again.", field: "code" }
      case "too_many":
        return { error: "Too many wrong tries. Ask for a new code.", field: "code", resend: true }
      case "no_code":
        return { error: "That code has run out. Ask for a new one.", field: "code", resend: true }
      default:
        return { error: "We couldn't check the code. Try again." }
    }
  } catch (error) {
    console.error("verify_email_login failed", error)
    return OFFLINE
  }

  await startBuyerSession(email)
  return { ok: true }
}

export async function signOutBuyer() {
  await endBuyerSession()
}
