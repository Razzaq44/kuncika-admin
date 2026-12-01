import { useState, type FormEvent } from 'react'
import { useNavigate } from 'react-router-dom'
import { ApiError, asApiError } from '../api/errors'
import { changePassword, updateMe } from '../api/queries'
import { useAuth } from '../auth/AuthContext'
import { Button } from '../components/Button'
import { ErrorDialog } from '../components/ErrorDialog'
import { NoticeDialog } from '../components/NoticeDialog'
import { TextField } from '../components/TextField'
import { fieldErrorsOf, focusInvalid } from '../lib/fieldErrors'
import { roleLabels } from '../lib/permissions'
import { usePage } from '../lib/usePage'

const invalid = (message: string, field: string) => new ApiError(0, 'invalid', message, field)

export function ProfilePage() {
  usePage('Profile')
  const { profile, replaceProfile, logout } = useAuth()
  const navigate = useNavigate()
  const [name, setName] = useState(profile?.full_name ?? '')
  const [phone, setPhone] = useState(profile?.phone ?? '')
  const [current, setCurrent] = useState('')
  const [next, setNext] = useState('')
  const [busy, setBusy] = useState<'details' | 'password' | null>(null)
  const [problem, setProblem] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)
  const [signOutAfter, setSignOutAfter] = useState(false)
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({})
  if (!profile) return null

  const run = async (event: FormEvent<HTMLFormElement>, which: 'details' | 'password', action: () => Promise<void>) => {
    event.preventDefault()
    const form = event.currentTarget
    setProblem(null)
    setFieldErrors({})
    setBusy(which)
    try {
      await action()
    } catch (error) {
      const found = asApiError(error)
      const inline = fieldErrorsOf(form, found)
      if (Object.keys(inline).length === 0) setProblem(found.message)
      else {
        setFieldErrors(inline)
        focusInvalid(form)
      }
    } finally {
      setBusy(null)
    }
  }

  const saveDetails = (event: FormEvent<HTMLFormElement>) =>
    run(event, 'details', async () => {
      if (name.trim() === '') throw invalid('Enter your name.', 'full_name')
      const result = await updateMe({ full_name: name.trim(), phone: phone.trim() })
      replaceProfile(result.data)
      setNotice('Profile saved.')
    })

  const savePassword = (event: FormEvent<HTMLFormElement>) =>
    run(event, 'password', async () => {
      if (current === '') throw invalid('Enter your current password.', 'current_password')
      if (next.length < 8) throw invalid('The new password needs at least 8 characters.', 'new_password')
      if (next === current) throw invalid('The new password must differ from the current one.', 'new_password')
      await changePassword(current, next)
      setSignOutAfter(true)
      setNotice('Password changed. Every session was signed out, so sign in again with the new password.')
    })

  const closeNotice = async () => {
    setNotice(null)
    if (!signOutAfter) return
    await logout()
    navigate('/login', { replace: true })
  }

  return (
    <div className="stack">
      <div className="page-head">
        <h1>Profile</h1>
      </div>
      <NoticeDialog message={notice} onClose={() => void closeNotice()} />
      <ErrorDialog message={problem} onClose={() => setProblem(null)} />
      <form className="panel stack" onSubmit={saveDetails} noValidate>
        <h2>Your details</h2>
        <div className="form-columns">
          <TextField label="Full name" name="full_name" autoComplete="name" maxLength={100} error={fieldErrors.full_name || undefined} value={name} onChange={(event) => (setName(event.target.value), setFieldErrors({ ...fieldErrors, full_name: '' }))} />
          <TextField label="Phone (optional)" name="phone" type="tel" inputMode="tel" autoComplete="tel" maxLength={20} error={fieldErrors.phone || undefined} value={phone} onChange={(event) => setPhone(event.target.value)} />
          <TextField label="Email" value={profile.email} readOnly hint="This is how you sign in. Ask a superadmin to change it." />
          <TextField label="Role" value={roleLabels[profile.role] ?? profile.role} readOnly />
        </div>
        <div className="save-bar">
          <Button type="submit" className="btn btn-primary" busy={busy === 'details'}>
            Save profile
          </Button>
        </div>
      </form>
      <form className="panel stack" onSubmit={savePassword} noValidate>
        <h2>Password</h2>
        <div className="form-columns">
          <TextField label="Current password" name="current_password" type="password" autoComplete="current-password" error={fieldErrors.current_password || undefined} value={current} onChange={(event) => (setCurrent(event.target.value), setFieldErrors({ ...fieldErrors, current_password: '' }))} />
          <TextField label="New password" name="new_password" type="password" autoComplete="new-password" hint="At least 8 characters. Changing it signs you out everywhere." error={fieldErrors.new_password || undefined} value={next} onChange={(event) => (setNext(event.target.value), setFieldErrors({ ...fieldErrors, new_password: '' }))} />
        </div>
        <div className="save-bar">
          <Button type="submit" className="btn btn-primary" busy={busy === 'password'}>
            Change password
          </Button>
        </div>
      </form>
    </div>
  )
}
