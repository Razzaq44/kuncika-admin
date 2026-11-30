import { NavLink, Outlet, useNavigate } from 'react-router-dom'
import { useAuth } from '../auth/AuthContext'
import { copyright, product } from '../brand'
import { roleLabels } from '../lib/permissions'

export function Shell() {
  const { profile, logout } = useAuth()
  const navigate = useNavigate()
  const signOut = async () => {
    await logout()
    navigate('/login', { replace: true })
  }
  if (!profile) return null
  return (
    <div className="shell">
      <a className="skip-link" href="#content">
        Skip to the content
      </a>
      <header className="shell-bar">
        <span className="brand">{product.name} · Back office</span>
        <div className="shell-user">
          <div className="shell-who">
            <span className="shell-role">{roleLabels[profile.role] ?? profile.role}</span>
            <span className="shell-name">{profile.full_name}</span>
          </div>
          <button type="button" className="btn" onClick={signOut}>
            Sign out
          </button>
        </div>
      </header>
      <nav className="shell-nav" aria-label="Back office">
        <NavLink to="/" end>
          Overview
        </NavLink>
        {profile.permissions.includes('booking.read') && <NavLink to="/bookings">Bookings</NavLink>}
      </nav>
      <main id="content" className="shell-main">
        <Outlet />
      </main>
      <footer className="shell-foot">
        <p>{copyright}</p>
      </footer>
    </div>
  )
}
