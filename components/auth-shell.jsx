import { Logo } from "@/components/logo"

export function AuthShell({ children }) {
  return (
    <main className="flex min-h-dvh flex-col items-center px-5 py-10">
      <Logo />
      <div className="mt-8 flex w-full flex-1 justify-center">{children}</div>
      <p className="mt-8 text-caption text-n-500">Guests buying tickets don&apos;t need an account.</p>
    </main>
  )
}
