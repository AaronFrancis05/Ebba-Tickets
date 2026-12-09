export function EmptyState({ icon: Icon, title, children, action }) {
  return (
    <div className="flex flex-col items-center rounded-md border border-dashed border-n-200 bg-n-0 px-6 py-14 text-center">
      {Icon && <Icon strokeWidth={1.75} className="size-6 text-n-500" aria-hidden="true" />}
      <h2 className="mt-3 text-h3 font-semibold text-n-900">{title}</h2>
      <p className="mt-2 max-w-[44ch] text-ui text-n-500">{children}</p>
      {action && <div className="mt-6">{action}</div>}
    </div>
  )
}
