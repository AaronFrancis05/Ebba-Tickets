// Offline tickets. Nothing is stored until a buyer taps "Save to this phone": then the
// ticket (or order) page and the files it needs are kept on the phone, so the page opens
// without data and its QR code keeps changing (the code is computed on the phone).
// Only saved /t/… and /o/… pages and Next.js build files are handled; everything else
// goes to the network untouched.

const PAGES = "ebba-pages-v1"
const ASSETS = "ebba-assets-v1"
const SAVABLE = /^\/(t|o)\/[0-9a-f]{32}$/
const HTML = { "content-type": "text/html; charset=utf-8" }

self.addEventListener("install", () => self.skipWaiting())
self.addEventListener("activate", (event) => event.waitUntil(self.clients.claim()))

/** Build files referenced by a page or a stylesheet (scripts, CSS, fonts). */
function assetUrls(text) {
  return [...new Set(text.match(/\/(?:_next\/static|brand|icons)\/[^"'\s)\\?#]+/g) ?? [])]
}

async function cacheAssets(urls) {
  const assets = await caches.open(ASSETS)
  await Promise.all(
    urls.map(async (url) => {
      if (await assets.match(url)) return
      const res = await fetch(url)
      if (!res.ok) return
      if (url.endsWith(".css")) {
        const css = await res.clone().text()
        await cacheAssets(assetUrls(css).filter((u) => u !== url))
      }
      await assets.put(url, res)
    })
  )
}

/** Keeps a page's HTML and every build file it needs. */
async function store(path, html) {
  await cacheAssets(assetUrls(html))
  const pages = await caches.open(PAGES)
  await pages.put(path, new Response(html, { headers: HTML }))
}

async function save(path) {
  if (!SAVABLE.test(path)) throw new Error("not savable")
  const res = await fetch(path, { credentials: "same-origin", cache: "no-store" })
  if (!res.ok) throw new Error(`HTTP ${res.status}`)
  await store(path, await res.text())
}

self.addEventListener("message", (event) => {
  const port = event.ports?.[0]
  if (event.data?.type !== "save" || !Array.isArray(event.data.paths)) return
  event.waitUntil(
    Promise.all(event.data.paths.map(save)).then(
      () => port?.postMessage({ ok: true }),
      (error) => port?.postMessage({ ok: false, error: String(error?.message ?? error) })
    )
  )
})

/** The saved copy, marked so the page knows its server time is old. */
async function offlineCopy(saved) {
  const html = await saved.text()
  return new Response(html.replace("</head>", '<meta name="ebba-offline" content="1"></head>'), { headers: HTML })
}

async function navigate(event, path) {
  const saved = await (await caches.open(PAGES)).match(path)
  if (!saved) return fetch(event.request)
  try {
    const res = await Promise.race([
      fetch(event.request),
      new Promise((_, reject) => setTimeout(() => reject(new Error("slow")), 5000)),
    ])
    // Online: refresh the saved copy so check-ins and new builds stay current.
    if (res.ok && !res.redirected && (res.headers.get("content-type") ?? "").includes("text/html")) {
      const copy = res.clone()
      event.waitUntil(copy.text().then((html) => store(path, html)).catch(() => {}))
    }
    return res
  } catch {
    return offlineCopy(saved)
  }
}

async function asset(request) {
  const assets = await caches.open(ASSETS)
  const hit = await assets.match(request.url)
  if (hit) return hit
  const res = await fetch(request)
  return res
}

self.addEventListener("fetch", (event) => {
  const { request } = event
  if (request.method !== "GET") return
  const url = new URL(request.url)
  if (url.origin !== self.location.origin) return
  if (request.mode === "navigate" && SAVABLE.test(url.pathname)) {
    event.respondWith(navigate(event, url.pathname))
  } else if (/^\/(_next\/static|brand|icons)\//.test(url.pathname)) {
    event.respondWith(asset(request))
  }
})
