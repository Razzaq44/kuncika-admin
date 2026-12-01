import type { Phase } from '../lib/promotion'

const icons: Record<string, string> = {
  Live: 'M5 12l5 5 9-10',
  Active: 'M5 12l5 5 9-10',
  Scheduled: 'M12 7v5l3 2M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18z',
  Ended: 'M6 6l12 12M18 6L6 18',
  'Used up': 'M12 8v5M12 16h.01M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18z',
  Inactive: 'M9 5v14M15 5v14',
}

export function PhaseLabel({ phase }: { phase: Phase }) {
  return (
    <span className={`status status-${phase.tone}`}>
      <svg className="icon" viewBox="0 0 24 24" aria-hidden="true" focusable="false">
        <path d={icons[phase.label] ?? icons.Live} />
      </svg>
      {phase.label}
    </span>
  )
}
