import { Navigate, Outlet, useLocation } from 'react-router-dom'
import { useAuth } from './AuthContext'

export function RequireStaff() {
  const { profile, restoring } = useAuth()
  const location = useLocation()
  if (restoring) return <p className="page-note" role="status">Loading</p>
  if (!profile) return <Navigate to={`/login?next=${encodeURIComponent(location.pathname + location.search)}`} replace />
  return <Outlet />
}
