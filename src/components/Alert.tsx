import type { ReactNode } from 'react'

type Props = { kind: 'success' | 'error'; children: ReactNode }

export function Alert({ kind, children }: Props) {
  return (
    <p className={`alert alert-${kind}`} role={kind === 'error' ? 'alert' : 'status'}>
      {children}
    </p>
  )
}
