import { bookingStatusLabels } from '../lib/status'

const tones: Record<string, string> = {
  held: 'warning',
  confirmed: 'success',
  picked_up: 'neutral',
  returned: 'neutral',
  completed: 'success',
  cancelled: 'neutral',
  expired: 'neutral',
}

const icons: Record<string, string> = {
  held: 'M12 7v5l3 2M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18z',
  confirmed: 'M5 12l5 5 9-10',
  picked_up: 'M5 12h14M13 6l6 6-6 6',
  returned: 'M19 12H5M11 6l-6 6 6 6',
  completed: 'M5 12l5 5 9-10',
  cancelled: 'M6 6l12 12M18 6L6 18',
  expired: 'M12 7v5l3 2M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18z',
}

export function StatusLabel({ status }: { status: string }) {
  return (
    <span className={`status status-${tones[status] ?? 'neutral'}`}>
      <svg className="icon" viewBox="0 0 24 24" aria-hidden="true" focusable="false">
        <path d={icons[status] ?? icons.held} />
      </svg>
      {bookingStatusLabels[status] ?? status}
    </span>
  )
}

export function ReviewLabel() {
  return (
    <span className="status status-warning">
      <svg className="icon" viewBox="0 0 24 24" aria-hidden="true" focusable="false">
        <path d="M12 8v5M12 16h.01M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18z" />
      </svg>
      Needs review
    </span>
  )
}
