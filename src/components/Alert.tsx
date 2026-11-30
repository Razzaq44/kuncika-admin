import type { ReactNode } from 'react'

type Props = { kind: 'success' | 'error' | 'warning'; title?: string; children: ReactNode }

export function Alert({ kind, title, children }: Props) {
  return (
    <p className={`alert alert-${kind}`} role={kind === 'error' ? 'alert' : 'status'}>
      {title && <strong>{title}: </strong>}
      {children}
    </p>
  )
}
