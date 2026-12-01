import type { Statement } from '../api/queries'

const looks = {
  issued: { tone: 'warning', label: 'Waiting for payment', icon: 'M12 7v5l3 2M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18z' },
  overdue: { tone: 'danger', label: 'Overdue', icon: 'M12 8v5M12 16h.01M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18z' },
  paid: { tone: 'success', label: 'Paid', icon: 'M5 12l5 5 9-10' },
  void: { tone: 'neutral', label: 'Void', icon: 'M6 6l12 12M18 6L6 18' },
} as const

export function StatementStatus({ statement }: { statement: Statement }) {
  const look = looks[statement.overdue ? 'overdue' : statement.status]
  return (
    <span className={`status status-${look.tone}`}>
      <svg className="icon" viewBox="0 0 24 24" aria-hidden="true" focusable="false">
        <path d={look.icon} />
      </svg>
      {look.label}
    </span>
  )
}
