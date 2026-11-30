import { getAccessLog, type AccessLogEntry, type PermissionMatrix } from '../api/queries'
import { formatDateTime } from '../lib/format'
import { useResource } from '../lib/useResource'

type Props = { matrix: PermissionMatrix }

const roleNames: Record<string, string> = { admin: 'Admin', management: 'Management' }

export function AccessLog({ matrix }: Props) {
  const { state } = useResource((signal) => getAccessLog(signal), [])
  const label = (key: string) => matrix.permissions.find((item) => item.key === key)?.label ?? key
  const list = (detail: Record<string, unknown>, name: string) => ((detail[name] as string[] | undefined) ?? []).map(label).join(', ')

  const describe = (entry: AccessLogEntry) => {
    if (entry.kind === 'theme') return entry.detail.action === 'reset' ? 'Went back to the built-in colors' : 'Saved the site colors'
    const added = list(entry.detail, 'added')
    const removed = list(entry.detail, 'removed')
    const parts = [added && `allowed: ${added}`, removed && `no longer allowed: ${removed}`].filter(Boolean)
    return `${roleNames[entry.target] ?? entry.target}: ${parts.length ? parts.join('; ') : 'saved with no difference'}`
  }

  return (
    <section className="panel stack" aria-labelledby="access-log-title">
      <h2 id="access-log-title">Recent changes</h2>
      {state.status === 'loading' && <p className="muted">Loading the changes</p>}
      {state.status === 'error' && <p role="alert">{state.error.message}</p>}
      {state.status === 'ready' && state.data.data.length === 0 && <p className="muted">Nothing has been changed yet.</p>}
      {state.status === 'ready' && state.data.data.length > 0 && (
        <ul className="log">
          {state.data.data.map((entry, index) => (
            <li key={index}>
              <span>{describe(entry)}</span>
              <span className="sub">
                {entry.changed_by}, {formatDateTime(entry.changed_at)}
              </span>
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}
