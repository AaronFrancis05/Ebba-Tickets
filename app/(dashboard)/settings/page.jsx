import { UserProfile } from "@clerk/nextjs"
import { PageHeader } from "@/components/dashboard/page-header"

export const metadata = { title: "Settings" }

export default function SettingsPage() {
  return (
    <>
      <PageHeader title="Settings" description="Your profile, sign-in methods and plan." />
      <div className="mt-8 [&_.cl-rootBox]:w-full [&_.cl-cardBox]:w-full [&_.cl-cardBox]:max-w-none [&_.cl-cardBox]:shadow-none [&_.cl-cardBox]:border [&_.cl-cardBox]:border-n-100">
        <UserProfile routing="hash" />
      </div>
    </>
  )
}
