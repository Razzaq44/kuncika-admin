import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'

export type RowAction = { label: string; to?: string; onSelect?: () => void; danger?: boolean }

type Props = { label: string; actions: RowAction[] }

export function RowMenu({ label, actions }: Props) {
  const [at, setAt] = useState<{ top: number; right: number } | null>(null)
  const button = useRef<HTMLButtonElement>(null)
  const menu = useRef<HTMLDivElement>(null)

  const isOpen = at !== null
  useEffect(() => {
    if (!isOpen) return
    const follow = () => {
      const rect = button.current?.getBoundingClientRect()
      if (rect) setAt({ top: rect.bottom + 4, right: window.innerWidth - rect.right })
    }
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return
      setAt(null)
      button.current?.focus()
    }
    const onPointer = (event: MouseEvent) => {
      if (!menu.current?.contains(event.target as Node) && !button.current?.contains(event.target as Node)) setAt(null)
    }
    menu.current?.querySelector<HTMLElement>('[role="menuitem"]')?.focus({ preventScroll: true })
    document.addEventListener('keydown', onKey)
    document.addEventListener('mousedown', onPointer)
    window.addEventListener('scroll', follow, true)
    window.addEventListener('resize', follow)
    return () => {
      document.removeEventListener('keydown', onKey)
      document.removeEventListener('mousedown', onPointer)
      window.removeEventListener('scroll', follow, true)
      window.removeEventListener('resize', follow)
    }
  }, [isOpen])

  const open = () => {
    const rect = button.current?.getBoundingClientRect()
    if (rect) setAt({ top: rect.bottom + 4, right: window.innerWidth - rect.right })
  }

  return (
    <>
      <button ref={button} type="button" className="btn btn-icon row-menu-button" aria-label={label} title={label} aria-haspopup="menu" aria-expanded={at !== null} onClick={() => (at ? setAt(null) : open())}>
        <svg className="icon" viewBox="0 0 24 24" aria-hidden="true" focusable="false">
          <path d="M12 5h.01M12 12h.01M12 19h.01" />
        </svg>
      </button>
      {at && (
        <div ref={menu} className="row-menu" role="menu" aria-label={label} style={{ top: at.top, right: at.right }}>
          {actions.map((action) =>
            action.to ? (
              <Link key={action.label} role="menuitem" className="row-menu-item" to={action.to}>
                {action.label}
              </Link>
            ) : (
              <button
                key={action.label}
                type="button"
                role="menuitem"
                className={action.danger ? 'row-menu-item row-menu-danger' : 'row-menu-item'}
                onClick={() => {
                  setAt(null)
                  action.onSelect?.()
                }}
              >
                {action.label}
              </button>
            ),
          )}
        </div>
      )}
    </>
  )
}
