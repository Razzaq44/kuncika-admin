import type { ButtonHTMLAttributes } from 'react'

type Props = ButtonHTMLAttributes<HTMLButtonElement> & { busy?: boolean }

export function Button({ busy = false, disabled, children, ...rest }: Props) {
  return (
    <button {...rest} disabled={disabled || busy} aria-busy={busy || undefined}>
      {children}
    </button>
  )
}
