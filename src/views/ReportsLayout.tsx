import { Link, NavLink, Navigate, Outlet, useLocation, useSearchParams } from 'react-router-dom'
import { useAuth } from '../auth/AuthContext'
import { usePage } from '../lib/usePage'
import { useWide } from '../lib/useWide'

export const reportSections = [
  { to: 'sales', label: 'Sales', about: 'Total revenue, paid bookings and rental type breakdown', permission: 'report.revenue.read' },
  { to: 'daily', label: 'Daily', about: 'Revenue per day, week or month', permission: 'report.revenue.read' },
  { to: 'cars', label: 'Cars', about: 'Fleet utilization and top earning cars', permission: 'report.fleet.read' },
  { to: 'drivers', label: 'Drivers', about: 'Driver trips, revenue and non-member deposits', permission: 'report.fleet.read' },
  { to: 'settlement', label: 'Settlement', about: 'Gateway MDR, platform commission and operator net', permission: 'commission.read' },
]

function allowedSections(permissions: string[]) {
  return reportSections.filter((section) => permissions.includes(section.permission))
}

export function ReportsLayout() {
  usePage('Reports')
  const { profile } = useAuth()
  const { pathname } = useLocation()
  const [params] = useSearchParams()
  const wide = useWide(900)
  if (!profile) return null
  const sections = allowedSections(profile.permissions)
  const atMenu = pathname.replace(/\/$/, '') === '/reports'
  const query = params.get('from') && params.get('to') ? `?from=${params.get('from')}&to=${params.get('to')}` : ''

  if (!wide) {
    return (
      <div className="stack">
        {!atMenu && (
          <Link className="back-link" to={`/reports${query}`}>
            Reports
          </Link>
        )}
        <Outlet />
      </div>
    )
  }

  return (
    <div className="settings-shell">
      <nav className="settings-nav" aria-label="Reports">
        {sections.map((section) => (
          <NavLink key={section.to} to={`/reports/${section.to}${query}`}>
            {section.label}
          </NavLink>
        ))}
      </nav>
      <div className="settings-body">
        <Outlet />
      </div>
    </div>
  )
}

export function ReportsIndex() {
  const { profile } = useAuth()
  const [params] = useSearchParams()
  const wide = useWide(900)
  if (!profile) return null
  const sections = allowedSections(profile.permissions)
  if (sections.length === 0) return <Navigate to="/" replace />
  const query = params.get('from') && params.get('to') ? `?from=${params.get('from')}&to=${params.get('to')}` : ''
  if (wide) return <Navigate to={`/reports/${sections[0].to}${query}`} replace />

  return (
    <div className="stack">
      <h1>Reports</h1>
      <ul className="settings-menu">
        {sections.map((section) => (
          <li key={section.to}>
            <Link to={`/reports/${section.to}${query}`}>
              <span className="settings-menu-text">
                <strong>{section.label}</strong>
                <span className="muted">{section.about}</span>
              </span>
              <svg className="icon" viewBox="0 0 24 24" aria-hidden="true" focusable="false">
                <path d="M9 6l6 6-6 6" />
              </svg>
            </Link>
          </li>
        ))}
      </ul>
    </div>
  )
}
