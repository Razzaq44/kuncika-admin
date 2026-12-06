import { useState, type FormEvent } from 'react'
import { ApiError, asApiError } from '../api/errors'
import { createStaff, listStaff } from '../api/queries'
import { Alert } from '../components/Alert'
import { Button } from '../components/Button'
import { ErrorDialog } from '../components/ErrorDialog'
import { SelectField } from '../components/Fields'
import { NoticeDialog } from '../components/NoticeDialog'
import { TextField } from '../components/TextField'
import { roleLabels, staffRoles } from '../lib/permissions'
import { usePage } from '../lib/usePage'
import { useResource } from '../lib/useResource'

type StaffRole = 'admin' | 'management' | 'superadmin'

const roleOptions = staffRoles.map((role) => ({ value: role, label: roleLabels[role] ?? role }))

export function StaffPage() {
  usePage('Staff')
  const { state, reload } = useResource((signal) => listStaff(signal), [])
  const [fullName, setFullName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [role, setRole] = useState<StaffRole>('admin')
  const [busy, setBusy] = useState(false)
  const [fields, setFields] = useState<Record<string, string>>({})
  const [problem, setProblem] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)

  async function onSubmit(event: FormEvent) {
    event.preventDefault()
    setBusy(true)
    setFields({})
    setProblem(null)
    try {
      const created = await createStaff({
        full_name: fullName.trim(),
        email: email.trim(),
        password,
        role,
      })
      setFullName('')
      setEmail('')
      setPassword('')
      setRole('admin')
      setNotice(`Created ${roleLabels[created.data.role] ?? created.data.role} account for ${created.data.email}`)
      reload()
    } catch (error) {
      if (error instanceof ApiError && error.code === 'invalid_request' && Object.keys(error.fields).length > 0) {
        setFields(error.fields)
      } else {
        setProblem(asApiError(error).message)
      }
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="stack">
      <div className="page-head">
        <h1>Staff</h1>
        <p className="muted">Create staff accounts and assign their role.</p>
      </div>

      <form className="panel form stack" onSubmit={onSubmit}>
        <h2>New staff account</h2>
        <div className="grid-2">
          <TextField label="Full name" value={fullName} onChange={(e) => setFullName(e.target.value)} error={fields.full_name} required />
          <TextField label="Email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} error={fields.email} required />
        </div>
        <div className="grid-2">
          <TextField
            label="Password"
            type="password"
            minLength={8}
            maxLength={72}
            hint="8 to 72 characters"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            error={fields.password}
            required
          />
          <SelectField label="Role" value={role} options={roleOptions} onChange={(e) => setRole(e.target.value as StaffRole)} error={fields.role} />
        </div>
        <div className="actions">
          <Button type="submit" className="btn primary" busy={busy}>
            Create staff account
          </Button>
        </div>
      </form>

      {state.status === 'loading' && (
        <div className="panel skeleton" role="status">
          <span className="visually-hidden">Loading staff</span>
          {Array.from({ length: 3 }, (_, index) => (
            <div key={index} className="skeleton-row" />
          ))}
        </div>
      )}
      {state.status === 'error' && (
        <Alert kind="error">
          {state.error.message}{' '}
          <button type="button" className="btn" onClick={reload}>
            Try again
          </button>
        </Alert>
      )}
      {state.status === 'ready' && (
        <div className="panel table-wrap">
          <table className="table">
            <thead>
              <tr>
                <th>Name</th>
                <th>Email</th>
                <th>Role</th>
              </tr>
            </thead>
            <tbody>
              {state.data.data.map((member) => (
                <tr key={member.id}>
                  <td>{member.full_name}</td>
                  <td>{member.email}</td>
                  <td>{roleLabels[member.role] ?? member.role}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <ErrorDialog message={problem} onClose={() => setProblem(null)} />
      <NoticeDialog message={notice} onClose={() => setNotice(null)} />
    </div>
  )
}
