import { Link, Outlet } from 'react-router-dom'
import { usePage } from '../lib/usePage'
import { useAuth } from './AuthContext'

export function RequirePermission({ permission }: { permission: string }) {
  const { profile } = useAuth()
  if (!profile?.permissions.includes(permission)) return <NoAccess />
  return <Outlet />
}

function NoAccess() {
  usePage('No access')
  return (
    <div className="stack">
      <h1>No access</h1>
      <p>Your role does not include this area. Ask the owner if you need it.</p>
      <p>
        <Link to="/">Back to the overview</Link>
      </p>
    </div>
  )
}
