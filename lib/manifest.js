// Per-page web app manifests, so "Add to home screen" opens that ticket or order directly.

export function pageManifest({ name, shortName, path }) {
  return Response.json(
    {
      name,
      short_name: shortName,
      start_url: path,
      scope: "/",
      display: "standalone",
      background_color: "#1a1c22",
      theme_color: "#1a1c22",
      icons: [
        { src: "/icons/app-192.png", sizes: "192x192", type: "image/png" },
        { src: "/icons/app-512.png", sizes: "512x512", type: "image/png" },
        { src: "/icons/app-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
      ],
    },
    { headers: { "content-type": "application/manifest+json", "cache-control": "private, max-age=3600" } }
  )
}
