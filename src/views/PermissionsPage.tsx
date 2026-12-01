import { useEffect, useState } from 'react'
import { asApiError } from '../api/errors'
import { getPermissions, replaceRolePermissions, type PermissionMatrix } from '../api/queries'
import { AccessLog } from '../components/AccessLog'
import { Alert } from '../components/Alert'
import { NoticeDialog } from '../components/NoticeDialog'
import { ErrorDialog } from '../components/ErrorDialog'
import { Button } from '../components/Button'
import { SelectField } from '../components/Fields'
import { useResource } from '../lib/useResource'
import { usePage } from '../lib/usePage'

const lockedKey = 'permission.manage'

type Draft = Record<string, string[]>

function draftOf(matrix: PermissionMatrix): Draft {
  return Object.fromEntries(matrix.roles.map((role) => [role.role, [...role.permissions]]))
}

const differs = (a: string[], b: string[]) => a.length !== b.length || a.some((key) => !b.includes(key))

export function PermissionsPage() {
  usePage('Permissions')
  const { state, reload } = useResource((signal) => getPermissions(signal), [])
  const [saved, setSaved] = useState<Draft | null>(null)
  const [draft, setDraft] = useState<Draft | null>(null)
  const [chosen, setChosen] = useState('')
  const [busy, setBusy] = useState(false)
  const [problem, setProblem] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)

  useEffect(() => {
    if (state.status !== 'ready') return
    const next = draftOf(state.data.data)
    setSaved(next)
    setDraft(draftOf(state.data.data))
    setChosen((current) => current || state.data.data.roles[0]?.role || '')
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
  const role = matrix.roles.find((item) => item.role === chosen) ?? matrix.roles[0]
  const groups = [...new Set(matrix.permissions.map((item) => item.group))]
  const current = draft[role.role] ?? []
  const changes = saved[role.role].filter((key) => !current.includes(key)).length + current.filter((key) => !saved[role.role].includes(key)).length

  const toggle = (key: string) => {
    setNotice(null)
    setDraft({ ...draft, [role.role]: current.includes(key) ? current.filter((item) => item !== key) : [...current, key] })
  }

  const save = async () => {
    setBusy(true)
    setProblem(null)
    setNotice(null)
    try {
      await replaceRolePermissions(role.role as Parameters<typeof replaceRolePermissions>[0], current)
      setNotice(`Saved. Everyone with the ${role.name} role gets the change on their next request.`)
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
      <p className="measure">Pick a role, then choose what it may do. The superadmin always keeps the permission to change permissions, so nobody can lock themselves out. A customer is not a staff role and is not listed.</p>
      <ErrorDialog message={problem} onClose={() => setProblem(null)} />
      <NoticeDialog message={notice} onClose={() => setNotice(null)} />
      <div className="panel stack">
        <SelectField
          label="Role"
          value={role.role}
          onChange={(event) => {
            setNotice(null)
            setChosen(event.target.value)
          }}
          options={matrix.roles.map((item) => ({ value: item.role, label: differs(saved[item.role], draft[item.role]) ? `${item.name} (unsaved changes)` : item.name }))}
        />
        {groups.map((group) => (
          <fieldset key={group} className="perm-group">
            <legend>{group}</legend>
            {matrix.permissions
              .filter((item) => item.group === group)
              .map((item) => {
                const owner = item.key === lockedKey
                return (
                  <label key={item.key} className="choice perm-row">
                    <input type="checkbox" checked={owner ? role.role === 'superadmin' : current.includes(item.key)} disabled={owner} onChange={() => toggle(item.key)} />
                    <span>
                      {item.label}
                      <span className="sub mono">{item.key}</span>
                    </span>
                  </label>
                )
              })}
          </fieldset>
        ))}
      </div>
      <p className="muted" role="status">
        {changes === 0 ? 'No changes yet.' : `${changes} ${changes === 1 ? 'change' : 'changes'} not saved.`}
      </p>
      <div className="actions">
        <button type="button" className="btn btn-plain" disabled={changes === 0 || busy} onClick={() => setDraft({ ...draft, [role.role]: [...saved[role.role]] })}>
          Reset changes
        </button>
        <Button type="button" className="btn btn-primary" busy={busy} disabled={changes === 0} onClick={save}>
          Save changes
        </Button>
      </div>
      <AccessLog matrix={matrix} />
    </div>
  )
}
