import "server-only"

import { currentUser } from "@clerk/nextjs/server"

/** Platform admins: signed-in users whose email is in ADMIN_EMAILS (comma-separated). */
export async function isAdmin() {
  const allowed = (process.env.ADMIN_EMAILS ?? "").split(",").map((e) => e.trim().toLowerCase()).filter(Boolean)
  if (allowed.length === 0) return false
  try {
    const user = await currentUser()
    return Boolean(user?.emailAddresses?.some((e) => e.verification?.status === "verified" && allowed.includes(e.emailAddress.toLowerCase())))
  } catch {
    return false
  }
}
