import { Suspense, useEffect, useState, type ReactNode } from 'react'
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom'
import { listMembers, trackUIActivity } from '../api/queries'
import { useAuth } from '../auth/AuthContext'
import { ThemeToggle } from './ThemeToggle'
import { BrandLogo } from './BrandLogo'
import { copyright, product } from '../brand'
import { useWide } from '../lib/useWide'
import { roleLabels } from '../lib/permissions'

const icons = {
  home: 'M3 11l9-8 9 8M5 10v10h14V10',
  list: 'M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01',
  menu: 'M4 6h16M4 12h16M4 18h16',
  gear: 'M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z',
  tag: 'M3 12V4h8l10 10-8 8L3 12zM7.5 8.5h.01',
  car: 'M5 16H3v-4l2-5h14l2 5v4h-2M5 16h14M7 16v2M17 16v2M3 12h18M7.5 13.5h.01M16.5 13.5h.01',
  user: 'M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2M12 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8z',
  receipt: 'M6 3h12v18l-3-2-3 2-3-2-3 2V3zM9 8h6M9 12h6',
  check: 'M9 5H7a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V7a2 2 0 0 0-2-2h-2M9 5a2 2 0 0 1 2-2h2a2 2 0 0 1 2 2 2 2 0 0 1-2 2h-2a2 2 0 0 1-2-2zM9 14l2 2 4-4',
  ticket: 'M3 9a2 2 0 0 0 0 6v3h18v-3a2 2 0 0 0 0-6V6H3v3zM13 6v12',
  card: 'M3 5h18v14H3zM9 12.5a2 2 0 1 0 0-4 2 2 0 0 0 0 4zM6 16c.5-2 5.5-2 6 0M14 10h4M14 14h4',
  chart: 'M4 19h16M7 16V9M12 16V5M17 16v-4',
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
  const [newMembers, setNewMembers] = useState(0)
  const wide = useWide(900)
  const canMembers = Boolean(profile?.permissions.includes('member.read'))

  useEffect(() => setOpen(false), [pathname])
  useEffect(() => {
    if (!profile) return
    trackUIActivity({ action: 'navigate', target_type: 'page', target_id: pathname, path: pathname }).catch(() => {})
    const onClick = (event: MouseEvent) => {
      const target = (event.target as HTMLElement | null)?.closest('[data-track]') as HTMLElement | null
      if (!target) return
      const label = (target.getAttribute('data-track') || target.getAttribute('aria-label') || target.textContent || '').trim().slice(0, 80)
      if (!label) return
      trackUIActivity({
        action: 'click',
        target_type: target.tagName.toLowerCase(),
        target_id: label,
        path: pathname,
      }).catch(() => {})
    }
    document.addEventListener('click', onClick, true)
    return () => document.removeEventListener('click', onClick, true)
  }, [pathname, profile])
  useEffect(() => {
    if (!canMembers) {
      setNewMembers(0)
      return
    }
    let active = true
    let controller = new AbortController()
    const load = () => {
      controller.abort()
      controller = new AbortController()
      listMembers({ status: 'submitted', per_page: 1 }, controller.signal)
        .then((res) => {
          if (active) setNewMembers(res.meta.total)
        })
        .catch(() => {})
    }
    load()
    window.addEventListener('rentcar:members-changed', load)
    return () => {
      active = false
      controller.abort()
      window.removeEventListener('rentcar:members-changed', load)
    }
  }, [canMembers, pathname])
  useEffect(() => {
    if (!open) return
    const close = (event: KeyboardEvent) => event.key === 'Escape' && setOpen(false)
    document.addEventListener('keydown', close)
    return () => document.removeEventListener('keydown', close)
  }, [open])

  if (!profile) return null
  const can = (permission: string) => profile.permissions.includes(permission)
  const canReports = can('report.revenue.read') || can('report.fleet.read') || can('commission.read')
  const canSettings = can('settings.manage') || can('appearance.manage') || can('permission.manage')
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
        <span className="side-name">
          <BrandLogo name={product.name} />
        </span>
        {!wide && <ThemeToggle />}
      </header>
      {open && <button type="button" className="shell-scrim" aria-label="Close the menu" tabIndex={-1} onClick={() => setOpen(false)} />}
      <aside id="sidebar" className="shell-side" data-open={open}>
        <div className="side-top">
          <div className="side-brand">
            <span className="side-name">
              <BrandLogo name={product.name} />
            </span>
            <span className="side-sub">Back office</span>
          </div>
          {wide && <ThemeToggle />}
        </div>
        <nav className="side-nav" aria-label="Back office" onClick={(e) => (e.target as Element).closest('a') && setOpen(false)}>
          <Item to="/" icon="home" end>
            Today
          </Item>
          {can('booking.read') && (
            <Item to="/work" icon="check">
              Work due
            </Item>
          )}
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
          {can('driver.read') && (
            <Item to="/drivers" icon="user">
              Drivers
            </Item>
          )}
          {can('member.read') && (
            <Item to="/members" icon="card">
              Members
              {newMembers > 0 && (
                <>
                  <span className="side-badge" aria-hidden="true">
                    {newMembers}
                  </span>
                  <span className="visually-hidden"> ({newMembers} new)</span>
                </>
              )}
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
          {can('commission.read') && (
            <Item to="/commission" icon="receipt">
              Commission
            </Item>
          )}
          {canReports && (
            <Item to="/reports" icon="chart">
              Reports
            </Item>
          )}
        </nav>
        <div className="side-foot">
          <div className="side-account">
            <NavLink to="/profile" className="side-profile" aria-label="Your profile">
              <span className="avatar" aria-hidden="true">
                {initials(profile.full_name)}
              </span>
              <span className="side-who">
                <span className="side-person">{profile.full_name}</span>
                <span className="side-role">{roleLabels[profile.role] ?? profile.role}</span>
              </span>
            </NavLink>
            {canSettings && (
              <NavLink to="/settings" className="btn btn-icon side-settings" aria-label="Settings" title="Settings">
                <Icon name="gear" />
              </NavLink>
            )}
          </div>
          <button type="button" className="btn side-signout" onClick={signOut}>
            Sign out
          </button>
        </div>
      </aside>
      <div className="shell-body">
        <main id="content" className="shell-main">
          <Suspense fallback={<p className="visually-hidden" role="status">Loading</p>}>
            <Outlet />
          </Suspense>
        </main>
        <footer className="shell-foot">
          <p>{copyright}</p>
        </footer>
      </div>
    </div>
  )
}
