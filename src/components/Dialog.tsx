import { useEffect, useRef, type ReactNode } from 'react'

type Props = { title: string; onClose: () => void; children: ReactNode; tone?: 'success' | 'error' }

export function Dialog({ title, onClose, children, tone }: Props) {
  const ref = useRef<HTMLDialogElement>(null)

  useEffect(() => {
    const dialog = ref.current
    if (dialog && !dialog.open) dialog.showModal()
  }, [])

  return (
    <dialog ref={ref} className={tone ? `dialog dialog-result dialog-${tone}` : 'dialog'} aria-labelledby="dialog-title" onClose={onClose} onCancel={onClose}>
      <div className="dialog-body">
        {tone && (
          <span className="result-icon" aria-hidden="true">
            <svg className="icon" viewBox="0 0 24 24" focusable="false">
              <path d={tone === 'success' ? 'M5 12.5l4.5 4.5L19 7.5' : 'M12 7v6M12 17h.01'} />
            </svg>
          </span>
        )}
        <h2 id="dialog-title">{title}</h2>
        {children}
      </div>
    </dialog>
  )
}
