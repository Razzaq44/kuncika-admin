type Item = { label: string; onRemove: () => void }

type Props = { items: Item[]; onClear: () => void; noun?: string; groupLabel?: string }

export function ActiveFilters({ items, onClear, noun = 'filter', groupLabel = 'Active filters' }: Props) {
  if (items.length === 0) return null
  return (
    <div className="active-filters" role="group" aria-label={groupLabel}>
      {items.map((item) => (
        <button key={item.label} type="button" className="filter-chip" aria-label={`Remove the ${noun} ${item.label}`} onClick={item.onRemove}>
          {item.label}
          <svg className="icon" viewBox="0 0 24 24" aria-hidden="true" focusable="false">
            <path d="M6 6l12 12M18 6L6 18" />
          </svg>
        </button>
      ))}
      {items.length > 1 && (
        <button type="button" className="btn btn-plain" onClick={onClear}>
          Clear all
        </button>
      )}
    </div>
  )
}
