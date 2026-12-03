import type { MemberStatusName } from '../api/queries'

const clock = 'M12 7v5l3 2M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18z'
const cross = 'M6 6l12 12M18 6L6 18'

export const memberStatuses: Record<MemberStatusName, { tone: string; label: string; icon: string }> = {
  draft: { tone: 'neutral', label: 'Not sent yet', icon: clock },
  submitted: { tone: 'warning', label: 'New application', icon: clock },
  survey: { tone: 'warning', label: 'Survey', icon: clock },
  verification: { tone: 'warning', label: 'Verification', icon: clock },
  active: { tone: 'success', label: 'Member', icon: 'M5 12l5 5 9-10' },
  rejected: { tone: 'danger', label: 'Not approved', icon: cross },
  revoked: { tone: 'neutral', label: 'Revoked', icon: cross },
}

export const listedStatuses = (Object.keys(memberStatuses) as MemberStatusName[]).filter((status) => status !== 'draft')

export function MemberStatus({ status }: { status: MemberStatusName }) {
  const look = memberStatuses[status]
  return (
    <span className={`status status-${look.tone}`}>
      <svg className="icon" viewBox="0 0 24 24" aria-hidden="true" focusable="false">
        <path d={look.icon} />
      </svg>
      {look.label}
    </span>
  )
}
