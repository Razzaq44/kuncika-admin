import { useAuth } from '../auth/AuthContext'
import { describePermission, roleLabels } from '../lib/permissions'
import { usePage } from '../lib/usePage'

export function OverviewPage() {
  usePage('Overview')
  const { profile } = useAuth()
  if (!profile) return null
  return (
    <div className="stack">
      <h1>Overview</h1>
      <section className="panel stack" aria-labelledby="access">
        <h2 id="access">Your access</h2>
        <p className="muted">
          You are signed in as {profile.full_name} with the {roleLabels[profile.role] ?? profile.role} role. The role decides which areas of the back office open to you.
        </p>
        <ul className="access-list">
          {profile.permissions.map((permission) => (
            <li key={permission}>{describePermission(permission)}</li>
          ))}
        </ul>
      </section>
    </div>
  )
}
