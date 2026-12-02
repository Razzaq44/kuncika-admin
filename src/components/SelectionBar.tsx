type Props = { count: number; onClear: () => void; onDelete: () => void }

export function SelectionBar({ count, onClear, onDelete }: Props) {
  return (
    <div className="selection-bar" role="status">
      <button type="button" className="btn btn-icon btn-plain" aria-label="Clear selection" title="Clear selection" onClick={onClear}>
        <svg className="icon" viewBox="0 0 24 24" aria-hidden="true" focusable="false">
          <path d="M6 6l12 12M18 6L6 18" />
        </svg>
      </button>
      <strong>{count} selected</strong>
      <button type="button" className="btn btn-danger" onClick={onDelete}>
        Delete {count}
      </button>
    </div>
  )
}
