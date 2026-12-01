import { useEffect, useState, type ReactNode } from 'react'
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom'
import { useAuth } from '../auth/AuthContext'
import { ThemeToggle } from './ThemeToggle'
import { copyright, product } from '../brand'
import { useWide } from '../lib/useWide'
import { roleLabels } from '../lib/permissions'

const icons = {
  home: 'M3 11l9-8 9 8M5 10v10h14V10',
  list: 'M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01',
  sliders: 'M4 21v-7M4 10V3M12 21v-9M12 8V3M20 21v-5M20 12V3M1 14h6M9 8h6M17 16h6',
  menu: 'M4 6h16M4 12h16M4 18h16',
  tag: 'M3 12V4h8l10 10-8 8L3 12zM7.5 8.5h.01',
  palette: 'M12 3a9 9 0 1 0 0 18c1.1 0 2-.9 2-2 0-.5-.2-1-.5-1.3-.3-.4-.5-.8-.5-1.3 0-1.1.9-2 2-2h2.4c2 0 3.6-1.6 3.6-3.6C21 6.5 17 3 12 3zM7.5 12h.01M10 8h.01M15 8h.01',
  shield: 'M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6l8-3z',
  car: 'M5 16H3v-4l2-5h14l2 5v4h-2M5 16h14M7 16v2M17 16v2M3 12h18M7.5 13.5h.01M16.5 13.5h.01',
  ticket: 'M3 9a2 2 0 0 0 0 6v3h18v-3a2 2 0 0 0 0-6V6H3v3zM13 6v12',
}

function Icon({ name }: { name: keyof typeof icons }) {
  return (
    <svg className="icon" viewBox="0 0 24 24" aria-hidden="true" focusable="false">
      <path d={icons[name]} />
    </svg>
  )
}

function Item({ to, icon, end, children }: { to: string; icon: keyof typeof icons; end?: boolean; children: ReactNode }) {
  return (
    <NavLink to={to} end={end}>
      <Icon name={icon} />
      {children}
    </NavLink>
  )
}

function initials(name: string): string {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((word) => word[0].toUpperCase())
    .join('')
}

export function Shell() {
  const { profile, logout } = useAuth()
  const navigate = useNavigate()
  const { pathname } = useLocation()
  const [open, setOpen] = useState(false)
  const wide = useWide(900)

  useEffect(() => setOpen(false), [pathname])
  useEffect(() => {
    if (!open) return
    const close = (event: KeyboardEvent) => event.key === 'Escape' && setOpen(false)
    document.addEventListener('keydown', close)
    return () => document.removeEventListener('keydown', close)
  }, [open])

  if (!profile) return null
  const can = (permission: string) => profile.permissions.includes(permission)
  const signOut = async () => {
    await logout()
    navigate('/login', { replace: true })
  }

  return (
    <div className="shell">
      <a className="skip-link" href="#content">
        Skip to the content
      </a>
      <header className="shell-top">
        <button type="button" className="btn btn-icon" aria-label="Menu" title="Menu" aria-expanded={open} aria-controls="sidebar" onClick={() => setOpen(!open)}>
          <Icon name="menu" />
        </button>
        <span className="side-name">{product.name}</span>
        {!wide && <ThemeToggle />}
      </header>
      {open && <button type="button" className="shell-scrim" aria-label="Close the menu" tabIndex={-1} onClick={() => setOpen(false)} />}
      <aside id="sidebar" className="shell-side" data-open={open}>
        <div className="side-top">
          <div className="side-brand">
            <span className="side-name">{product.name}</span>
            <span className="side-sub">Back office</span>
          </div>
          {wide && <ThemeToggle />}
        </div>
        <nav className="side-nav" aria-label="Back office">
          <Item to="/" icon="home" end>
            Today
          </Item>
          {can('booking.read') && (
            <Item to="/bookings" icon="list">
              Bookings
            </Item>
          )}
          {can('car.read') && (
            <Item to="/cars" icon="car">
              Cars
            </Item>
          )}
          {can('promotion.manage') && (
            <Item to="/promotions" icon="tag">
              Promotions
            </Item>
          )}
          {can('voucher.manage') && (
            <Item to="/vouchers" icon="ticket">
              Vouchers
            </Item>
          )}
        </nav>
        <div className="side-foot">
          {(can('settings.manage') || can('appearance.manage') || can('permission.manage')) && (
            <nav className="side-nav" aria-label="Manage">
              {can('settings.manage') && (
                <Item to="/settings" icon="sliders">
                  Settings
                </Item>
              )}
              {can('appearance.manage') && (
                <Item to="/appearance" icon="palette">
                  Appearance
                </Item>
              )}
              {can('permission.manage') && (
                <Item to="/permissions" icon="shield">
                  Permissions
                </Item>
              )}
            </nav>
          )}
          <div className="side-account">
            <span className="avatar" aria-hidden="true">
              {initials(profile.full_name)}
            </span>
            <div className="side-who">
              <span className="side-person">{profile.full_name}</span>
              <span className="side-role">{roleLabels[profile.role] ?? profile.role}</span>
            </div>
          </div>
          <button type="button" className="btn side-signout" onClick={signOut}>
            Sign out
          </button>
        </div>
      </aside>
      <div className="shell-body">
        <main id="content" className="shell-main">
          <Outlet />
        </main>
        <footer className="shell-foot">
          <p>{copyright}</p>
        </footer>
      </div>
    </div>
  )
}
