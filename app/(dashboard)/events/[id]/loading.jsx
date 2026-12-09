export default function Loading() {
  return (
    <div aria-busy="true" aria-label="Loading event">
      <div className="h-4 w-16 animate-pulse rounded-sm bg-n-50" />
      <div className="mt-6 border-b border-n-100 pb-6">
        <div className="h-8 w-1/2 animate-pulse rounded-sm bg-n-100" />
        <div className="mt-3 h-4 w-1/3 animate-pulse rounded-sm bg-n-50" />
      </div>
      <div className="mt-8 h-24 animate-pulse rounded-md border border-n-100 bg-n-0" />
      <div className="mt-10 h-40 animate-pulse rounded-md border border-n-100 bg-n-0" />
    </div>
  )
}
