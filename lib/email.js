import "server-only"

// Email goes out through Resend (resend.com). Until RESEND_API_KEY and EMAIL_FROM
// are set, nothing is sent: callers get { sent: false, reason: "not_configured" }.
// Outside production the message is printed to the server log instead, so the
// flows can be tried locally.

export function emailEnabled() {
  return Boolean(process.env.RESEND_API_KEY && process.env.EMAIL_FROM)
}

const escape = (s) =>
  String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c])

/**
 * A plain, readable email: a heading, short paragraphs, and an optional button.
 * `blocks` are strings (paragraphs) or { code } (a big login code).
 */
export function renderEmail({ heading, blocks = [], button, footer }) {
  const parts = blocks.map((b) =>
    typeof b === "string"
      ? `<p style="margin:0 0 16px;font-size:16px;line-height:1.55;color:#2b2e36">${escape(b)}</p>`
      : `<p style="margin:0 0 16px;font-size:32px;line-height:1.2;letter-spacing:6px;font-weight:700;color:#1a1c22;font-family:ui-monospace,Menlo,Consolas,monospace">${escape(b.code)}</p>`
  )
  const btn = button
    ? `<p style="margin:24px 0"><a href="${escape(button.href)}" style="display:inline-block;background:#1a1c22;color:#ffffff;text-decoration:none;font-weight:600;font-size:16px;padding:12px 20px;border-radius:8px">${escape(button.label)}</a></p>
<p style="margin:0 0 16px;font-size:13px;line-height:1.5;color:#6b6f7a">Or open this link: <a href="${escape(button.href)}" style="color:#6b6f7a">${escape(button.href)}</a></p>`
    : ""
  const html = `<!doctype html><html><body style="margin:0;padding:0;background:#f4f3f0">
<div style="max-width:520px;margin:0 auto;padding:32px 24px;font-family:-apple-system,Segoe UI,Roboto,Helvetica,Arial,sans-serif">
<p style="margin:0 0 24px;font-size:14px;font-weight:700;letter-spacing:.04em;color:#1a1c22">EBBA TICKETS</p>
<h1 style="margin:0 0 16px;font-size:22px;line-height:1.3;color:#1a1c22">${escape(heading)}</h1>
${parts.join("\n")}
${btn}
${footer ? `<p style="margin:32px 0 0;font-size:13px;line-height:1.5;color:#6b6f7a">${escape(footer)}</p>` : ""}
</div></body></html>`

  const text = [
    heading,
    "",
    ...blocks.map((b) => (typeof b === "string" ? b : b.code)).flatMap((b) => [b, ""]),
    ...(button ? [`${button.label}: ${button.href}`, ""] : []),
    ...(footer ? [footer] : []),
  ].join("\n")

  return { html, text }
}

/** Sends one email. Returns { sent: true, id } or { sent: false, reason }. Never throws. */
export async function sendEmail({ to, subject, html, text }) {
  if (!emailEnabled()) {
    if (process.env.NODE_ENV !== "production") {
      console.info(`[email not configured] To: ${to}\nSubject: ${subject}\n\n${text}`)
    }
    return { sent: false, reason: "not_configured" }
  }
  try {
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${process.env.RESEND_API_KEY}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        from: process.env.EMAIL_FROM,
        to: [to],
        subject,
        html,
        text,
        ...(process.env.EMAIL_REPLY_TO ? { reply_to: process.env.EMAIL_REPLY_TO } : {}),
      }),
      signal: AbortSignal.timeout(10_000),
    })
    const body = await res.json().catch(() => null)
    if (!res.ok) {
      console.error("Resend send failed", res.status, body?.message ?? body?.name ?? null)
      return { sent: false, reason: "send_failed" }
    }
    return { sent: true, id: body?.id ?? null }
  } catch (error) {
    console.error("Resend send failed", error?.message ?? error)
    return { sent: false, reason: "send_failed" }
  }
}
