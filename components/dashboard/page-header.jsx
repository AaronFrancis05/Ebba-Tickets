export function PageHeader({ title, description, actions }) {
  return (
    <div className="flex flex-col gap-4 border-b border-n-100 pb-6 sm:flex-row sm:items-end sm:justify-between">
      <div className="min-w-0">
        <h1 className="poster text-[36px] leading-none text-n-900">{title}</h1>
        {description && <p className="mt-1 text-ui text-n-500">{description}</p>}
      </div>
      {actions && <div className="flex shrink-0 gap-2">{actions}</div>}
    </div>
  )
}
