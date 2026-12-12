"use client"

import { useEffect, useState } from "react"
import { CircleCheck, Download, Loader } from "lucide-react"

import { Button } from "@/components/ui/button"

const ICON = { strokeWidth: 1.75, "aria-hidden": true }
const PAGES = "ebba-pages-v1"

async function savedAlready(paths) {
  if (!("caches" in window)) return false
  const cache = await caches.open(PAGES)
  const hits = await Promise.all(paths.map((p) => cache.match(p)))
  return hits.every(Boolean)
}

/** Registers the offline worker and asks it to keep these pages. Resolves { ok } or { ok: false }. */
async function saveForOffline(paths) {
  await navigator.serviceWorker.register("/sw.js", { scope: "/" })
  const { active } = await navigator.serviceWorker.ready
  if (!active) return { ok: false }
  return new Promise((resolve) => {
    const channel = new MessageChannel()
    const timer = setTimeout(() => resolve({ ok: false }), 30000)
    channel.port1.onmessage = (e) => {
      clearTimeout(timer)
      resolve(e.data ?? { ok: false })
    }
    active.postMessage({ type: "save", paths }, [channel.port2])
  })
}

function isIos() {
  return /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1)
}

/**
 * "Save to this phone": keeps the ticket (or order) pages on the phone so they open
 * without data at the gate. Then offers to add them to the home screen.
 */
export function SaveOffline({ paths, what = "ticket" }) {
  const [state, setState] = useState("unknown") // unknown | unsupported | idle | saving | saved | failed
  const [install, setInstall] = useState(null)
  const [ios, setIos] = useState(false)
  const key = paths.join(",")

  useEffect(() => {
    if (!("serviceWorker" in navigator) || !("caches" in window) || !window.isSecureContext) {
      setState("unsupported")
      return
    }
    setIos(isIos())
    savedAlready(key.split(",")).then((yes) => setState(yes ? "saved" : "idle"), () => setState("idle"))
    const onPrompt = (e) => {
      e.preventDefault()
      setInstall(e)
    }
    window.addEventListener("beforeinstallprompt", onPrompt)
    return () => window.removeEventListener("beforeinstallprompt", onPrompt)
  }, [key])

  if (state === "unknown" || state === "unsupported") return null

  const save = async () => {
    setState("saving")
    try {
      const res = await saveForOffline(key.split(","))
      setState(res.ok ? "saved" : "failed")
    } catch {
      setState("failed")
    }
  }

  const addToHome = async () => {
    install.prompt()
    await install.userChoice.catch(() => null)
    setInstall(null)
  }

  if (state === "saved") {
    return (
      <div role="status" className="rounded-lg bg-ink-900 p-4 ring-1 ring-ink-800">
        <p className="flex items-center gap-2 text-ui font-semibold text-ink-50">
          <CircleCheck {...ICON} className="size-5 shrink-0 text-signal" />
          Saved on this phone
        </p>
        <p className="mt-1 text-caption text-ink-300">
          This {what} opens even without data, and its code keeps changing. Open it from this same browser.
        </p>
        {install ? (
          <Button variant="outline-night" className="mt-3 w-full" onClick={addToHome}>
            Add to home screen
          </Button>
        ) : ios ? (
          <p className="mt-2 text-caption text-ink-300">To find it fast: tap Share, then Add to Home Screen.</p>
        ) : null}
      </div>
    )
  }

  return (
    <div>
      <Button variant="outline-night" className="w-full" disabled={state === "saving"} onClick={save}>
        {state === "saving" ? <Loader {...ICON} className="animate-spin motion-reduce:animate-none" /> : <Download {...ICON} />}
        {state === "saving" ? "Saving…" : "Save to this phone"}
      </Button>
      <p role={state === "failed" ? "alert" : undefined} className="mt-2 text-caption text-ink-300">
        {state === "failed"
          ? "We couldn't save it. Check your connection and try again."
          : `So the ${what} opens at the gate even without data.`}
      </p>
    </div>
  )
}
