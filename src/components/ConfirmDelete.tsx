import { Button } from './Button'
import { Dialog } from './Dialog'

type Props = { one: string; many: string; names: string[]; note: string; busy: boolean; onConfirm: () => void; onClose: () => void }

export function ConfirmDelete({ one, many, names, note, busy, onConfirm, onClose }: Props) {
  const noun = names.length === 1 ? one : many
  return (
    <Dialog title={`Delete ${names.length} ${noun}?`} onClose={onClose}>
      <ul>
        {names.slice(0, 5).map((name, index) => (
          <li key={index}>{name}</li>
        ))}
        {names.length > 5 && <li>and {names.length - 5} more</li>}
      </ul>
      <p>{note}</p>
      <div className="dialog-actions">
        <button type="button" className="btn btn-plain" onClick={onClose}>
          Keep them
        </button>
        <Button type="button" className="btn btn-danger" busy={busy} onClick={onConfirm}>
          Delete {names.length} {noun}
        </Button>
      </div>
    </Dialog>
  )
}
