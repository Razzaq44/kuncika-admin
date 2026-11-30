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
            Overview
          </Item>
          {can('booking.read') && (
            <Item to="/bookings" icon="list">
              Bookings
            </Item>
          )}
          {can('promotion.manage') && (
            <Item to="/promotions" icon="tag">
              Promotions
            </Item>
          )}
        </nav>
        <div className="side-foot">
          {can('settings.manage') && (
            <nav className="side-nav" aria-label="Manage">
              <Item to="/settings" icon="sliders">
                Settings
              </Item>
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
