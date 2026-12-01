type Props = { count: number; onClear: () => void; onDelete: () => void }

export function SelectionBar({ count, onClear, onDelete }: Props) {
  return (
    <div className="selection-bar" role="status">
      <strong>{count} selected</strong>
      <button type="button" className="btn btn-plain" onClick={onClear}>
        Clear selection
      </button>
      <button type="button" className="btn btn-danger" onClick={onDelete}>
        Delete {count}
      </button>
    </div>
  )
}
