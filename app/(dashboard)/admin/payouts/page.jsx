import { notFound } from "next/navigation"

import { PageHeader } from "@/components/dashboard/page-header"
import { LoadError } from "@/components/dashboard/load-error"
import { AdminPayouts } from "@/components/dashboard/admin-payouts"
import { isAdmin } from "@/lib/admin"
import { createPublicSupabaseClient } from "@/utils/supabase"

export const metadata = { title: "Send payouts", robots: { index: false } }
export const dynamic = "force-dynamic"

export default async function AdminPayoutsPage() {
  if (!(await isAdmin())) notFound()
  const { data, error } = await createPublicSupabaseClient().rpc("admin_payouts", { p_secret: process.env.PAYMENTS_DB_SECRET })
  const failed = error || data?.error
  if (failed) console.error("admin_payouts failed", error ?? data.error)

  return (
    <>
      <PageHeader title="Send payouts" description="Payouts organizers have requested. Send each one from your Flutterwave dashboard, then mark it here." />
      {failed ? (
        <div className="mt-8"><LoadError what="payout requests" retryHref="/admin/payouts" /></div>
      ) : (
        <AdminPayouts payouts={data.payouts} />
      )}
    </>
  )
}
