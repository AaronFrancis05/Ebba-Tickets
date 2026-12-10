import Link from "next/link"

import { PageHeader } from "@/components/dashboard/page-header"
import { LoadError } from "@/components/dashboard/load-error"
import { Payouts } from "@/components/dashboard/payouts"
import { isAdmin } from "@/lib/admin"
import { getPayouts } from "@/lib/payouts"

export const metadata = { title: "Payouts" }
export const dynamic = "force-dynamic"

export default async function PayoutsPage() {
  const [data, admin] = await Promise.all([getPayouts(), isAdmin()])
  if (data.error) console.error("getPayouts failed", data.error)

  return (
    <>
      <PageHeader
        title="Payouts"
        description="Your ticket money, after the 5% Ebba Tickets fee, sent to your mobile money."
        actions={admin ? <Link href="/admin/payouts" className="text-ui font-medium text-n-700 underline underline-offset-4 hover:text-n-900">Send requested payouts</Link> : null}
      />
      {data.error ? (
        <div className="mt-8">
          <LoadError what="your payouts" retryHref="/payouts" />
        </div>
      ) : (
        <Payouts account={data.account} balance={data.balance} payouts={data.payouts} live={data.live} enabled={data.enabled} />
      )}
    </>
  )
}
