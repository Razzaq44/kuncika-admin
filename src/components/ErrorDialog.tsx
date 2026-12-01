import { Dialog } from './Dialog'

type Props = { message: string | null; onClose: () => void }

export function ErrorDialog({ message, onClose }: Props) {
  if (!message) return null
  return (
    <Dialog title="Could not save" tone="error" onClose={onClose}>
      <p role="alert" className="error-detail">
        {message}
      </p>
      <div className="dialog-actions">
        <button type="button" className="btn btn-primary" autoFocus onClick={onClose}>
          Back to the form
        </button>
      </div>
    </Dialog>
  )
}
