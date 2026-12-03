import { useId, type InputHTMLAttributes, type ReactNode } from 'react'

type Props = InputHTMLAttributes<HTMLInputElement> & { label: string; error?: string; hint?: string; hideLabel?: boolean; action?: ReactNode }

export function TextField({ label, error, hint, hideLabel, action, ...rest }: Props) {
  const id = useId()
  const errorId = `${id}-error`
  const hintId = `${id}-hint`
  return (
    <div className="field">
      <label htmlFor={id} className={hideLabel ? 'visually-hidden' : undefined}>
        {label}
      </label>
      {rest.type === 'date' || rest.type === 'datetime-local' ? (
        <div className="date-wrap">
          <input id={id} className="input" aria-invalid={error ? true : undefined} aria-describedby={[error ? errorId : null, hint ? hintId : null].filter(Boolean).join(' ') || undefined} {...rest} />
          <svg className="icon date-icon" viewBox="0 0 24 24" aria-hidden="true" focusable="false">
            <rect x="3" y="5" width="18" height="16" rx="3" />
            <path d="M8 3v4M16 3v4M3 10h18" />
          </svg>
        </div>
      ) : (
        <div className="input-row">
          <input id={id} className="input" aria-invalid={error ? true : undefined} aria-describedby={[error ? errorId : null, hint ? hintId : null].filter(Boolean).join(' ') || undefined} {...rest} />
          {action}
        </div>
      )}
      {hint && (
        <p id={hintId} className="muted">
          {hint}
        </p>
      )}
      {error && (
        <p id={errorId} className="field-error">
          {error}
        </p>
      )}
    </div>
  )
}
