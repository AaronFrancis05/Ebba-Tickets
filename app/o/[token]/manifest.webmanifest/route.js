import { pageManifest } from "@/lib/manifest"

const TOKEN = /^[0-9a-f]{32}$/

export async function GET(_request, { params }) {
  const { token } = await params
  if (!TOKEN.test(token)) return new Response("Not found", { status: 404 })
  return pageManifest({ name: "Ebba Tickets: your tickets", shortName: "My tickets", path: `/o/${token}` })
}
