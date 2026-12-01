import { Dialog } from './Dialog'

type Props = { message: string | null; onClose: () => void }

export function NoticeDialog({ message, onClose }: Props) {
  if (!message) return null
  return (
    <Dialog title="Done" tone="success" onClose={onClose}>
      <p role="status" className="notice-detail">
        {message}
      </p>
      <div className="dialog-actions">
        <button type="button" className="btn btn-primary" autoFocus onClick={onClose}>
          OK
        </button>
      </div>
    </Dialog>
  )
}
