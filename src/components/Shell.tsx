import { NavLink, Outlet, useNavigate } from 'react-router-dom'
import { useAuth } from '../auth/AuthContext'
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
        <span className="brand">Car rental · Back office</span>
        <div className="shell-user">
          <span className="shell-name">{profile.full_name}</span>
          <span className="role-badge">{roleLabels[profile.role] ?? profile.role}</span>
          <button type="button" className="btn" onClick={signOut}>
            Sign out
          </button>
        </div>
      </header>
      <nav className="shell-nav" aria-label="Back office">
        <NavLink to="/" end>
          Overview
        </NavLink>
      </nav>
      <main id="content" className="shell-main">
        <Outlet />
      </main>
    </div>
  )
}
