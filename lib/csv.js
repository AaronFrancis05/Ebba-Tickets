// CSV files that open cleanly in Excel, Google Sheets and Numbers.

/**
 * Text that starts with = + - @ (or a tab or return) is run as a formula by
 * spreadsheet apps, so buyer-typed text gets a leading apostrophe.
 */
function cell(value) {
  if (value === null || value === undefined) return ""
  if (typeof value === "number") return String(value)
  let s = String(value)
  if (/^[=+\-@\t\r]/.test(s)) s = `'${s}`
  return /[",\r\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s
}

/** `header` is a list of column names, `rows` a list of lists in the same order. */
export function toCsv(header, rows) {
  return [header, ...rows].map((r) => r.map(cell).join(",")).join("\r\n") + "\r\n"
}

/** Saves the CSV in the browser. The byte-order mark makes Excel read it as UTF-8. */
export function downloadCsv(filename, csv) {
  const url = URL.createObjectURL(new Blob(["﻿", csv], { type: "text/csv;charset=utf-8" }))
  const a = document.createElement("a")
  a.href = url
  a.download = filename
  document.body.appendChild(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}

/** "friday-shorts-sandals" from an event name, for file names. */
export function fileSlug(name) {
  return (
    String(name ?? "")
      .normalize("NFKD")
      .replace(/[̀-ͯ]/g, "")
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "")
      .slice(0, 60) || "event"
  )
}

// "2026-12-13 20:00" in Kampala time: sorts correctly and spreadsheets read it as a date.
export const csvTime = (iso) => {
  if (!iso) return ""
  const p = Object.fromEntries(
    new Intl.DateTimeFormat("en-GB", {
      timeZone: "Africa/Kampala", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hourCycle: "h23",
    }).formatToParts(new Date(iso)).map((x) => [x.type, x.value])
  )
  return `${p.year}-${p.month}-${p.day} ${p.hour}:${p.minute}`
}
