import { useEffect, useState } from 'react'
import { asApiError } from '../api/errors'
import { getPermissions, replaceRolePermissions, type PermissionMatrix } from '../api/queries'
import { Alert } from '../components/Alert'
import { Button } from '../components/Button'
import { useResource } from '../lib/useResource'
import { usePage } from '../lib/usePage'

const editable = ['admin', 'management'] as const
type Editable = (typeof editable)[number]
type Draft = Record<Editable, string[]>

const lockedKey = 'permission.manage'

function draftOf(matrix: PermissionMatrix): Draft {
  const pick = (role: Editable) => matrix.roles.find((item) => item.role === role)?.permissions ?? []
  return { admin: [...pick('admin')], management: [...pick('management')] }
}

export function PermissionsPage() {
  usePage('Permissions')
  const { state, reload } = useResource((signal) => getPermissions(signal), [])
  const [saved, setSaved] = useState<Draft | null>(null)
  const [draft, setDraft] = useState<Draft | null>(null)
  const [busy, setBusy] = useState(false)
  const [problem, setProblem] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)

  useEffect(() => {
    if (state.status !== 'ready') return
    const next = draftOf(state.data.data)
    setSaved(next)
    setDraft({ admin: [...next.admin], management: [...next.management] })
  }, [state])

  if (state.status === 'loading' || !draft || !saved) {
    return (
      <div className="stack">
        <h1>Permissions</h1>
        <div className="panel skeleton" role="status">
          <span className="visually-hidden">Loading permissions</span>
          {Array.from({ length: 5 }, (_, index) => (
            <div key={index} className="skeleton-row" />
          ))}
        </div>
      </div>
    )
  }
  if (state.status === 'error') {
    return (
      <div className="stack">
        <h1>Permissions</h1>
        <Alert kind="error">{state.error.message}</Alert>
        <div className="actions">
          <button type="button" className="btn" onClick={reload}>
            Try again
          </button>
        </div>
      </div>
    )
  }

  const matrix = state.data.data
  const groups = [...new Set(matrix.permissions.map((item) => item.group))]
  const names = Object.fromEntries(matrix.roles.map((role) => [role.role, role.name]))
  const changes = editable.reduce((total, role) => total + saved[role].filter((key) => !draft[role].includes(key)).length + draft[role].filter((key) => !saved[role].includes(key)).length, 0)

  const toggle = (role: Editable, key: string) => {
    setNotice(null)
    setDraft({ ...draft, [role]: draft[role].includes(key) ? draft[role].filter((item) => item !== key) : [...draft[role], key] })
  }

  const save = async () => {
    setBusy(true)
    setProblem(null)
    setNotice(null)
    try {
      for (const role of editable) {
        const differs = saved[role].length !== draft[role].length || saved[role].some((key) => !draft[role].includes(key))
        if (differs) await replaceRolePermissions(role, draft[role])
      }
      setNotice('Saved. Everyone with these roles gets the change on their next request.')
      reload()
    } catch (error) {
      setProblem(asApiError(error).message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="stack">
      <div className="page-head">
        <h1>Permissions</h1>
      </div>
      <p className="measure">Choose what each staff role may do. The superadmin always has everything and cannot be changed. A customer is not a staff role and is not listed.</p>
      {problem && <Alert kind="error">{problem}</Alert>}
      {notice && <Alert kind="success">{notice}</Alert>}
      <div className="table-wrap" role="region" aria-label="Permissions by role" tabIndex={0}>
        <table className="table matrix">
          <caption className="visually-hidden">What each role may do</caption>
          <thead>
            <tr>
              <th scope="col">What it allows</th>
              {matrix.roles.map((role) => (
                <th key={role.role} scope="col" className="check-col">
                  {role.name}
                </th>
              ))}
            </tr>
          </thead>
          {groups.map((group) => (
            <tbody key={group}>
              <tr className="group-row">
                <th scope="colgroup" colSpan={matrix.roles.length + 1}>
                  {group}
                </th>
              </tr>
              {matrix.permissions
                .filter((item) => item.group === group)
                .map((item) => (
                  <tr key={item.key}>
                    <th scope="row">
                      {item.label}
                      <span className="sub mono">{item.key}</span>
                    </th>
                    {matrix.roles.map((role) => {
                      const isLocked = role.locked
                      const never = item.key === lockedKey && !isLocked
                      const checked = isLocked || (!never && draft[role.role as Editable].includes(item.key))
                      return (
                        <td key={role.role} className="check-col">
                          <label className="check-cell">
                            <input
                              type="checkbox"
                              checked={checked}
                              disabled={isLocked || never}
                              aria-label={`${names[role.role]}: ${item.label}`}
                              onChange={() => toggle(role.role as Editable, item.key)}
                            />
                          </label>
                        </td>
                      )
                    })}
                  </tr>
                ))}
            </tbody>
          ))}
        </table>
      </div>
      <p className="muted" role="status">
        {changes === 0 ? 'No changes yet.' : `${changes} ${changes === 1 ? 'change' : 'changes'} not saved.`}
      </p>
      <div className="actions">
        <button type="button" className="btn btn-plain" disabled={changes === 0 || busy} onClick={() => setDraft({ admin: [...saved.admin], management: [...saved.management] })}>
          Reset changes
        </button>
        <Button type="button" className="btn btn-primary" busy={busy} disabled={changes === 0} onClick={save}>
          Save changes
        </Button>
      </div>
    </div>
  )
}
