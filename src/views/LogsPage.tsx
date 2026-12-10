import { useState } from 'react'
import { listAPILogs, listActivityLogs } from '../api/queries'
import { Alert } from '../components/Alert'
import { Button } from '../components/Button'
import { SelectField } from '../components/Fields'
import { roleLabels } from '../lib/permissions'
import { usePage } from '../lib/usePage'
import { useResource } from '../lib/useResource'

type Tab = 'activity' | 'api'
type ActivityKind = '' | 'mutation' | 'ui'
type APIStatusFilter = '' | '4xx' | '5xx'

function formatTime(iso: string): string {
  return new Date(iso).toLocaleString('en-GB', { dateStyle: 'short', timeStyle: 'medium' })
}

function formatDiff(before: unknown, after: unknown): string {
  if (!before && !after) return '—'
  if (before && after) return `${JSON.stringify(before)} → ${JSON.stringify(after)}`
  return JSON.stringify(after ?? before)
}

export function LogsPage() {
  usePage('Logs')
  const [tab, setTab] = useState<Tab>('activity')
  const [kind, setKind] = useState<ActivityKind>('')
  const [statusFilter, setStatusFilter] = useState<APIStatusFilter>('')
  const [page, setPage] = useState(1)

  const activity = useResource(
    (signal) => (tab === 'activity' ? listActivityLogs({ kind: kind || undefined, page, per_page: 25 }, signal) : Promise.resolve(null)),
    [tab, kind, page],
  )
  const apiLogs = useResource(
    (signal) => (tab === 'api' ? listAPILogs({ status: statusFilter || undefined, page, per_page: 25 }, signal) : Promise.resolve(null)),
    [tab, statusFilter, page],
  )

  const active = tab === 'activity' ? activity : apiLogs
  const meta = active.state.status === 'ready' && active.state.data ? active.state.data.meta : null
  const totalPages = meta ? Math.max(1, Math.ceil(meta.total / meta.per_page)) : 1

  return (
    <div className="stack">
      <div className="page-head">
        <h1>Logs</h1>
        <p className="muted">Staff actions & UI clicks (30 days) and failed API requests (3 days).</p>
      </div>

      <div className="actions">
        <Button
          type="button"
          className={tab === 'activity' ? 'btn primary' : 'btn'}
          onClick={() => {
            setTab('activity')
            setPage(1)
          }}
        >
          Activity logs
        </Button>
        <Button
          type="button"
          className={tab === 'api' ? 'btn primary' : 'btn'}
          onClick={() => {
            setTab('api')
            setPage(1)
          }}
        >
          API errors (3d)
        </Button>
      </div>

      {tab === 'activity' ? (
        <div className="panel">
          <SelectField
            label="Filter"
            value={kind}
            options={[
              { value: '', label: 'All activity' },
              { value: 'mutation', label: 'Data & price changes' },
              { value: 'ui', label: 'UI navigation & clicks' },
            ]}
            onChange={(e) => {
              setKind(e.target.value as ActivityKind)
              setPage(1)
            }}
          />
        </div>
      ) : (
        <div className="panel">
          <SelectField
            label="Status"
            value={statusFilter}
            options={[
              { value: '', label: 'All errors (4xx & 5xx)' },
              { value: '5xx', label: 'Server errors (5xx)' },
              { value: '4xx', label: 'Client errors (4xx)' },
            ]}
            onChange={(e) => {
              setStatusFilter(e.target.value as APIStatusFilter)
              setPage(1)
            }}
          />
        </div>
      )}

      {active.state.status === 'loading' && (
        <div className="panel skeleton" role="status">
          <span className="visually-hidden">Loading logs</span>
          {Array.from({ length: 4 }, (_, index) => (
            <div key={index} className="skeleton-row" />
          ))}
        </div>
      )}

      {active.state.status === 'error' && (
        <Alert kind="error">
          {active.state.error.message}{' '}
          <button type="button" className="btn" onClick={active.reload}>
            Try again
          </button>
        </Alert>
      )}

      {tab === 'activity' && activity.state.status === 'ready' && activity.state.data && (
        <div className="panel table-wrap">
          {activity.state.data.data.length === 0 ? (
            <p className="muted">No activity recorded yet.</p>
          ) : (
            <table className="table">
              <thead>
                <tr>
                  <th>Time</th>
                  <th>Staff</th>
                  <th>Action</th>
                  <th>Target</th>
                  <th>Details</th>
                </tr>
              </thead>
              <tbody>
                {activity.state.data.data.map((row) => (
                  <tr key={row.id}>
                    <td>{formatTime(row.created_at)}</td>
                    <td>
                      {row.actor_email || '—'} ({roleLabels[row.actor_role] ?? row.actor_role})
                    </td>
                    <td>
                      <code>{row.action}</code>
                    </td>
                    <td>{[row.target_type, row.target_id].filter(Boolean).join(': ') || row.path}</td>
                    <td>
                      <code>{formatDiff(row.before_data, row.after_data)}</code>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      )}

      {tab === 'api' && apiLogs.state.status === 'ready' && apiLogs.state.data && (
        <div className="panel table-wrap">
          {apiLogs.state.data.data.length === 0 ? (
            <p className="muted">No failed API requests in the last 3 days.</p>
          ) : (
            <table className="table">
              <thead>
                <tr>
                  <th>Time</th>
                  <th>Status</th>
                  <th>Request</th>
                  <th>Error</th>
                  <th>Request ID</th>
                </tr>
              </thead>
              <tbody>
                {apiLogs.state.data.data.map((row) => (
                  <tr key={row.id}>
                    <td>{formatTime(row.created_at)}</td>
                    <td>{row.status}</td>
                    <td>
                      <code>
                        {row.method} {row.path}
                      </code>
                    </td>
                    <td>{[row.error_code, row.error_message].filter(Boolean).join(' — ') || '—'}</td>
                    <td>
                      <code>{row.request_id}</code>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      )}

      {meta && totalPages > 1 && (
        <div className="actions">
          <Button type="button" className="btn" disabled={page <= 1} onClick={() => setPage((p) => p - 1)}>
            Previous
          </Button>
          <span className="muted">
            Page {page} of {totalPages}
          </span>
          <Button type="button" className="btn" disabled={page >= totalPages} onClick={() => setPage((p) => p + 1)}>
            Next
          </Button>
        </div>
      )}
    </div>
  )
}
