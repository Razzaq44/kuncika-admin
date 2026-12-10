import { Link, NavLink, Navigate, Outlet, useLocation } from 'react-router-dom'
import { useAuth } from '../auth/AuthContext'
import { useWide } from '../lib/useWide'
import { usePage } from '../lib/usePage'

export const settingsSections = [
  { to: 'general', label: 'General', about: 'Business name, contact and email footer', permission: 'settings.manage' },
  { to: 'booking', label: 'Booking', about: 'Rental length, payment hold and booking code', permission: 'settings.manage' },
  { to: 'refunds', label: 'Refunds', about: 'Refund days and percentages', permission: 'settings.manage' },
  { to: 'commission', label: 'Commission', about: 'Platform commission and the MDR of each payment method', permission: 'settings.manage' },
  { to: 'appearance', label: 'Appearance', about: 'Colors of the storefront and this back office', permission: 'appearance.manage' },
  { to: 'permissions', label: 'Permissions', about: 'What each role may do', permission: 'permission.manage' },
  { to: 'staff', label: 'Staff', about: 'Create and list staff accounts', permission: 'permission.manage' },
  { to: 'logs', label: 'Logs', about: 'API errors (3 days) and staff activity', permission: 'permission.manage' },
]

function allowedSections(permissions: string[]) {
  return settingsSections.filter((section) => permissions.includes(section.permission))
}

export function SettingsLayout() {
  usePage('Settings')
  const { profile } = useAuth()
  const { pathname } = useLocation()
  const wide = useWide(900)
  if (!profile) return null
  const sections = allowedSections(profile.permissions)
  const atMenu = pathname.replace(/\/$/, '') === '/settings'
  if (!wide) {
    return (
      <div className="stack">
        {!atMenu && (
          <Link className="back-link" to="/settings">
            Settings
          </Link>
        )}
        <Outlet />
      </div>
    )
  }
  return (
    <div className="settings-shell">
      <nav className="settings-nav" aria-label="Settings">
        {sections.map((section) => (
          <NavLink key={section.to} to={`/settings/${section.to}`}>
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

export function SettingsIndex() {
  const { profile } = useAuth()
  const wide = useWide(900)
  if (!profile) return null
  const sections = allowedSections(profile.permissions)
  if (sections.length === 0) return <Navigate to="/" replace />
  if (wide) return <Navigate to={`/settings/${sections[0].to}`} replace />
  return (
    <div className="stack">
      <h1>Settings</h1>
      <ul className="settings-menu">
        {sections.map((section) => (
          <li key={section.to}>
            <Link to={`/settings/${section.to}`}>
              <span className="settings-menu-text">
                <strong>{section.label}</strong>
                <span className="sub">{section.about}</span>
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
