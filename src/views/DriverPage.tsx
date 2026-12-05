import { useState, type FormEvent } from 'react'
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom'
import { ApiError, asApiError } from '../api/errors'
import { createDriver, createDriverBlock, deleteDriver, deleteDriverBlock, getDriver, listDriverBlocks, updateDriver, uploadDriverDocument, type Driver, type DriverDocumentKind } from '../api/queries'
import { useAuth } from '../auth/AuthContext'
import { Alert } from '../components/Alert'
import { BlocksPanel } from '../components/BlocksPanel'
import { Button } from '../components/Button'
import { ConfirmDelete } from '../components/ConfirmDelete'
import { DriverDocument } from '../components/DriverDocument'
import { ErrorDialog } from '../components/ErrorDialog'
import { NoticeDialog } from '../components/NoticeDialog'
import { SelectField, TextAreaField } from '../components/Fields'
import { Switch } from '../components/Switch'
import { TextField } from '../components/TextField'
import { fieldErrorsOf, focusInvalid } from '../lib/fieldErrors'
import { todayInJakarta } from '../lib/format'
import { useResource } from '../lib/useResource'
import { usePage } from '../lib/usePage'

type Draft = {
  full_name: string
  phone: string
  phone2: string
  email: string
  ktp_number: string
  birth_date: string
  address: string
  license_number: string
  license_class: string
  license_expires_on: string
  emergency_name: string
  emergency_phone: string
  notes: string
  daily_wage: string
  status: 'active' | 'inactive'
}

const blank: Draft = { full_name: '', phone: '', phone2: '', email: '', ktp_number: '', birth_date: '', address: '', license_number: '', license_class: '', license_expires_on: '', emergency_name: '', emergency_phone: '', notes: '', daily_wage: '', status: 'active' }

const licenseClasses = ['A', 'A Umum', 'B1', 'B1 Umum', 'B2', 'B2 Umum']

const invalid = (message: string, field: string) => new ApiError(0, 'invalid', message, field)

const draftOf = (driver: Driver): Draft => ({
  full_name: driver.full_name,
  phone: driver.phone,
  phone2: driver.phone2 ?? '',
  email: driver.email ?? '',
  ktp_number: driver.ktp_number ?? '',
  birth_date: driver.birth_date ?? '',
  address: driver.address ?? '',
  license_number: driver.license_number,
  license_class: driver.license_class ?? '',
  license_expires_on: driver.license_expires_on ?? '',
  emergency_name: driver.emergency_name ?? '',
  emergency_phone: driver.emergency_phone ?? '',
  notes: driver.notes ?? '',
  daily_wage: typeof (driver as Driver & { daily_wage?: number | null }).daily_wage === 'number' ? String((driver as Driver & { daily_wage?: number | null }).daily_wage) : '',
  status: driver.status,
})

const phoneLike = /^[0-9+() -]{5,20}$/

function bodyOf(draft: Draft) {
  const text = (value: string) => value.trim()
  const body = Object.fromEntries(Object.entries(draft).filter(([name]) => name !== 'status' && name !== 'daily_wage').map(([name, value]) => [name, text(value as string)])) as Omit<Draft, 'status' | 'daily_wage'>
  if (body.full_name === '') throw invalid("Enter the driver's name.", 'full_name')
  if (body.phone === '') throw invalid('Enter the WhatsApp number.', 'phone')
  if (body.ktp_number === '') throw invalid('Enter the KTP number.', 'ktp_number')
  if (!/^\d{16}$/.test(body.ktp_number)) throw invalid('The KTP number has 16 digits.', 'ktp_number')
  if (body.license_number === '') throw invalid('Enter the driving license number.', 'license_number')
  if (body.license_class === '') throw invalid('Choose the license class.', 'license_class')
  if (body.license_expires_on === '') throw invalid('Enter the date the license expires.', 'license_expires_on')
  if (body.license_expires_on < todayInJakarta()) throw invalid('This license has expired.', 'license_expires_on')
  if (body.email !== '' && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(body.email)) throw invalid('Enter an email address like name@example.com.', 'email')
  if (body.phone2 !== '' && !phoneLike.test(body.phone2)) throw invalid('Enter a phone number with digits only, 5 to 20 characters.', 'phone2')
  if (body.emergency_phone !== '' && !phoneLike.test(body.emergency_phone)) throw invalid('Enter a phone number with digits only, 5 to 20 characters.', 'emergency_phone')
  if (body.birth_date !== '' && body.birth_date >= todayInJakarta()) throw invalid('The date of birth must be in the past.', 'birth_date')
  const wageRaw = text(draft.daily_wage)
  let dailyWage: number | undefined
  if (wageRaw !== '') {
    if (!/^\d+$/.test(wageRaw)) throw invalid('The daily wage must be a whole number from 0 to 10.000.000.', 'daily_wage')
    const parsed = Number(wageRaw)
    if (parsed > 10000000) throw invalid('The daily wage must be a whole number from 0 to 10.000.000.', 'daily_wage')
    dailyWage = parsed
  }
  return {
    ...body,
    ...(dailyWage !== undefined ? { daily_wage: dailyWage } : {}),
    license_class: body.license_class as NonNullable<Driver['license_class']>,
  }
}

export function DriverPage() {
  const { id } = useParams()
  return id === undefined ? <Editor driver={null} /> : <Loader id={id} />
}

function Loader({ id }: { id: string }) {
  const { state, reload } = useResource((signal) => getDriver(id, signal), [id])
  if (state.status === 'loading') return <p role="status">Loading the driver</p>
  if (state.status === 'error') {
    return (
      <div className="stack">
        <Link className="back-link" to="/drivers">
          Drivers
        </Link>
        <h1>{state.error.status === 404 ? 'Driver not found' : 'The driver could not be loaded'}</h1>
        <Alert kind="error">{state.error.message}</Alert>
        {state.error.status !== 404 && (
          <button type="button" className="btn" onClick={reload}>
            Try again
          </button>
        )}
      </div>
    )
  }
  return <Editor key={state.data.data.id} driver={state.data.data} />
}

function Editor({ driver: initial }: { driver: Driver | null }) {
  const { profile } = useAuth()
  const can = (permission: string) => Boolean(profile?.permissions.includes(permission))
  usePage(initial ? initial.full_name : 'New driver')
  const navigate = useNavigate()
  const location = useLocation()
  const [driver, setDriver] = useState<Driver | null>(initial)
  const [draft, setDraft] = useState<Draft>(initial ? draftOf(initial) : blank)
  const [busy, setBusy] = useState(false)
  const [problem, setProblem] = useState<string | null>(null)
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({})
  const [notice, setNotice] = useState<string | null>((location.state as { notice?: string } | null)?.notice ?? null)
  const [picked, setPicked] = useState<Record<DriverDocumentKind, File | null>>({ license: null, ktp: null })
  const [versions, setVersions] = useState<Record<DriverDocumentKind, number>>({ license: 0, ktp: 0 })
  const [uploading, setUploading] = useState<DriverDocumentKind | null>(null)
  const [confirmingDelete, setConfirmingDelete] = useState(false)
  const editable = can('driver.write')
  const set = (name: keyof Draft, value: string) => {
    setDraft({ ...draft, [name]: value })
    if (fieldErrors[name]) setFieldErrors({ ...fieldErrors, [name]: '' })
  }

  const save = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const form = event.currentTarget
    setNotice(null)
    setProblem(null)
    setFieldErrors({})
    const fail = (error: unknown) => {
      const found = asApiError(error)
      const conflict: Record<string, string> = {}
      if (found.code === 'license_taken') conflict.license_number = 'Another driver already has this license number.'
      if (found.code === 'ktp_taken') conflict.ktp_number = 'Another driver already has this KTP number.'
      const inline = Object.keys(conflict).length > 0 ? conflict : fieldErrorsOf(form, found)
      if (Object.keys(inline).length === 0) return setProblem(found.message)
      setFieldErrors(inline)
      focusInvalid(form)
    }
    let body
    try {
      body = bodyOf(draft)
      if (!driver && !picked.license) throw invalid('Choose the photo of the driving license.', 'license_photo')
      if (!driver && !picked.ktp) throw invalid('Choose the photo of the KTP.', 'ktp_photo')
    } catch (error) {
      fail(error)
      return
    }
    setBusy(true)
    try {
      if (driver) {
        const result = await updateDriver(driver.id, body)
        setDriver(result.data)
        setDraft(draftOf(result.data))
        setNotice('Driver saved.')
      } else {
        const created = await createDriver(body)
        const failed: string[] = []
        for (const kind of ['license', 'ktp'] as const) {
          try {
            await uploadDriverDocument(created.data.id, kind, picked[kind] as File)
          } catch (error) {
            failed.push(`${kind === 'license' ? 'The license photo' : 'The KTP photo'} did not upload: ${asApiError(error).message}`)
          }
        }
        const note = failed.length === 0 ? 'Driver added. You can block days of leave for them below.' : `Driver added, but ${failed.join(' ')} Upload it below; the driver is not assigned to bookings until both photos are there.`
        navigate(`/drivers/${created.data.id}`, { replace: true, state: { notice: note } })
      }
    } catch (error) {
      fail(error)
    } finally {
      setBusy(false)
    }
  }

  const pickDocument = async (kind: DriverDocumentKind, file: File) => {
    const label = kind === 'license' ? 'license' : 'KTP'
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type) || file.size > 5 * 1024 * 1024) {
      setFieldErrors({ ...fieldErrors, [`${kind}_photo`]: `${file.name}: choose a JPG, PNG or WebP image of 5 MB or less.` })
      return
    }
    setFieldErrors({ ...fieldErrors, [`${kind}_photo`]: '' })
    if (!driver) {
      setPicked({ ...picked, [kind]: file })
      return
    }
    setNotice(null)
    setProblem(null)
    setUploading(kind)
    try {
      const result = await uploadDriverDocument(driver.id, kind, file)
      setDriver(result.data)
      setVersions((current) => ({ ...current, [kind]: current[kind] + 1 }))
      setNotice(`The ${label} photo is saved.`)
    } catch (error) {
      setProblem(asApiError(error).message)
    } finally {
      setUploading(null)
    }
  }

  const switchStatus = async (next: boolean) => {
    const status = next ? 'active' : 'inactive'
    if (!driver) {
      setDraft({ ...draft, status })
      return
    }
    setNotice(null)
    setProblem(null)
    setBusy(true)
    try {
      const result = await updateDriver(driver.id, { status })
      setDriver(result.data)
      setDraft((current) => ({ ...current, status: result.data.status }))
      setNotice(next ? 'The driver can be assigned to bookings again.' : 'The driver is switched off. Bookings already made keep them.')
    } catch (error) {
      setProblem(asApiError(error).message)
    } finally {
      setBusy(false)
    }
  }

  const removeDriver = async () => {
    if (!driver) return
    setBusy(true)
    setProblem(null)
    try {
      await deleteDriver(driver.id)
      navigate('/drivers', { state: { notice: `${driver.full_name} deleted.` } })
    } catch (error) {
      setProblem(asApiError(error).message)
      setConfirmingDelete(false)
      setBusy(false)
    }
  }

  const text = (label: string, name: keyof Draft, extra: { type?: string; inputMode?: 'tel' | 'numeric' | 'email'; maxLength?: number; hint?: string; autoComplete?: string } = {}) => (
    <TextField label={label} name={name} autoComplete={extra.autoComplete ?? 'off'} type={extra.type} inputMode={extra.inputMode} maxLength={extra.maxLength} hint={extra.hint} error={fieldErrors[name] || undefined} value={draft[name]} onChange={(event) => set(name, event.target.value)} />
  )

  return (
    <div className="stack">
      <Link className="back-link" to="/drivers">
        Drivers
      </Link>
      <div className="page-head">
        <h1>{driver ? driver.full_name : 'New driver'}</h1>
        {editable ? (
          <Switch name="Available for bookings with a driver" labels={['Active', 'Inactive']} checked={draft.status === 'active'} disabled={busy} onChange={(next) => void switchStatus(next)} />
        ) : (
          <span className={`status status-${draft.status === 'active' ? 'success' : 'neutral'}`}>{draft.status === 'active' ? 'Active' : 'Inactive'}</span>
        )}
      </div>
      <NoticeDialog message={notice} onClose={() => setNotice(null)} />
      <ErrorDialog message={problem} onClose={() => setProblem(null)} />
      {driver && !driver.complete && <Alert kind="warning">This driver is not assigned to bookings until the KTP number, the license class and expiry, and both photos are saved.</Alert>}
      <form className="panel stack" onSubmit={save} noValidate>
        <fieldset className="plain-fieldset stack" disabled={!editable}>
          <h2>Identity</h2>
          <div className="form-columns">
            {text('Full name', 'full_name', { maxLength: 100, autoComplete: 'name' })}
            {text('KTP number', 'ktp_number', { inputMode: 'numeric', maxLength: 16, hint: '16 digits.' })}
            {text('WhatsApp number', 'phone', { type: 'tel', inputMode: 'tel', maxLength: 20 })}
            {text('Second WhatsApp number (optional)', 'phone2', { type: 'tel', inputMode: 'tel', maxLength: 20 })}
            {text('Email (optional)', 'email', { type: 'email', inputMode: 'email', maxLength: 100 })}
            {text('Date of birth (optional)', 'birth_date', { type: 'date' })}
            {text('Daily wage (Rp, optional)', 'daily_wage', { inputMode: 'numeric', hint: 'Leave blank to use the default setting.' })}
          </div>
          <TextAreaField label="Address (optional)" maxLength={300} value={draft.address} onChange={(event) => set('address', event.target.value)} />
        </fieldset>
        <fieldset className="plain-fieldset stack" disabled={!editable}>
          <h2>Driving license</h2>
          <div className="form-columns">
            {text('License number', 'license_number', { maxLength: 30, hint: 'Saved in capital letters. Two drivers cannot share a number.' })}
            <SelectField label="License class" name="license_class" value={draft.license_class} error={fieldErrors.license_class || undefined} onChange={(event) => set('license_class', event.target.value)} options={[{ value: '', label: 'Choose' }, ...licenseClasses.map((value) => ({ value, label: value }))]} />
            {text('Expires on', 'license_expires_on', { type: 'date' })}
          </div>
          <div className="form-columns">
            <DriverDocument label="Photo of the driving license" kind="license" driverId={driver?.id} present={driver?.has_license_photo ?? false} version={versions.license} picked={picked.license} editable={editable} busy={uploading === 'license' || busy} error={fieldErrors.license_photo || undefined} onPick={(file) => void pickDocument('license', file)} />
            <DriverDocument label="Photo of the KTP" kind="ktp" driverId={driver?.id} present={driver?.has_ktp_photo ?? false} version={versions.ktp} picked={picked.ktp} editable={editable} busy={uploading === 'ktp' || busy} error={fieldErrors.ktp_photo || undefined} onPick={(file) => void pickDocument('ktp', file)} />
          </div>
        </fieldset>
        <fieldset className="plain-fieldset stack" disabled={!editable}>
          <h2>Emergency contact</h2>
          <div className="form-columns">
            {text('Name (optional)', 'emergency_name', { maxLength: 100 })}
            {text('Phone (optional)', 'emergency_phone', { type: 'tel', inputMode: 'tel', maxLength: 20 })}
          </div>
          <TextAreaField label="Notes (optional)" maxLength={1000} hint="Only staff see this." value={draft.notes} onChange={(event) => set('notes', event.target.value)} />
        </fieldset>
        {editable && (
          <div className="save-bar">
            {driver && (
              <button type="button" className="btn btn-danger" onClick={() => setConfirmingDelete(true)}>
                Delete driver
              </button>
            )}
            <Link className="btn btn-plain" to="/drivers">
              Cancel
            </Link>
            <Button type="submit" className="btn btn-primary" busy={busy}>
              {driver ? 'Save driver' : 'Add driver'}
            </Button>
          </div>
        )}
      </form>
      {driver ? (
        <BlocksPanel ownerId={driver.id} editable={can('driver_block.write')} words={leaveWords} api={leaveApi} />
      ) : (
        <p className="muted">Save the driver first; then you can block days of leave for them.</p>
      )}
      {confirmingDelete && driver && (
        <ConfirmDelete
          one="driver"
          many="drivers"
          names={[driver.full_name]}
          note="Their license and KTP photos and their leave days are deleted too. This cannot be undone. A driver that bookings used cannot be deleted; switch them off instead."
          busy={busy}
          onConfirm={() => void removeDriver()}
          onClose={() => setConfirmingDelete(false)}
        />
      )}
    </div>
  )
}

const leaveWords = {
  key: 'leave',
  title: 'Leave',
  intro: 'Days the driver is not available. They are not assigned to a booking on them, and a block is refused while an active booking already covers those days.',
  loading: 'Loading the leave days',
  empty: 'No leave is planned.',
  addTitle: 'Block days',
  endLabel: 'Back on',
  submit: 'Block these days',
  pickDays: 'Pick the first day and the day the driver is back. The last day is not included.',
  added: 'The driver is blocked for those days.',
  removed: 'The block is removed. The driver can be assigned on those days again.',
  removeTitle: 'Remove this leave block?',
  removeBody: 'The driver can be assigned to bookings on those days again.',
}

const leaveApi = { list: listDriverBlocks, create: createDriverBlock, remove: deleteDriverBlock }
