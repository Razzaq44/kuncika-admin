import { Button } from './Button'
import { Dialog } from './Dialog'

type Props = { name: string; busy: boolean; onKeep: () => void; onConfirm: () => void }

export function SwitchOffDialog({ name, busy, onKeep, onConfirm }: Props) {
  return (
    <Dialog title={`Switch off ${name}?`} onClose={onKeep}>
      <p>New bookings stop getting this discount and its banner leaves the storefront. Bookings already made keep what they got. You can switch it back on at any time.</p>
      <div className="dialog-actions">
        <button type="button" className="btn btn-plain" onClick={onKeep}>
          Keep it on
        </button>
        <Button type="button" className="btn btn-primary" busy={busy} onClick={onConfirm}>
          Switch off promotion
        </Button>
      </div>
    </Dialog>
  )
}
