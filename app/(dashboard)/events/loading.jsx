export default function Loading() {
  return (
    <div aria-busy="true" aria-label="Loading events">
      <div className="border-b border-n-100 pb-6">
        <div className="h-8 w-32 animate-pulse rounded-sm bg-n-100" />
        <div className="mt-2 h-4 w-64 animate-pulse rounded-sm bg-n-50" />
      </div>
      <div className="mt-8 divide-y divide-n-100 rounded-md border border-n-100 bg-n-0">
        {[0, 1, 2].map((i) => (
          <div key={i} className="flex items-center gap-4 p-4">
            <div className="flex-1 space-y-2">
              <div className="h-4 w-2/5 animate-pulse rounded-sm bg-n-100" />
              <div className="h-3 w-1/4 animate-pulse rounded-sm bg-n-50" />
            </div>
            <div className="hidden h-4 w-24 animate-pulse rounded-sm bg-n-50 md:block" />
          </div>
        ))}
      </div>
    </div>
  )
}
